import { Router } from 'express';
import express from 'express';
import { getPrismaClient } from '../lib/database';
import pino from 'pino';

const router = Router();
const logger = pino();

/**
 * RevenueCat Webhook Handler
 *
 * This endpoint receives webhook events from RevenueCat when subscription events occur:
 * - INITIAL_PURCHASE: User starts trial or subscribes immediately
 * - RENEWAL: Subscription renews (trial converted to paid)
 * - CANCELLATION: User cancels subscription
 * - EXPIRATION: Subscription expires
 *
 * Documentation: https://www.revenuecat.com/docs/webhooks
 */
router.post('/revenuecat', async (req, res) => {
  try {
    const event = req.body;

    logger.info({ event }, 'RevenueCat webhook received');

    // Extract event data
    const eventType = event.event?.type;
    const appUserId = event.event?.app_user_id; // This is the Firebase UID we set
    const productId = event.event?.product_id;
    const entitlementIds = event.event?.entitlement_ids || [];
    const periodType = event.event?.period_type; // "TRIAL" or "NORMAL"
    const expirationDate = event.event?.expiration_at_ms;

    if (!eventType || !appUserId) {
      logger.warn({ event }, 'Missing required fields in webhook');
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const prisma = getPrismaClient();

    // Find the user by Firebase UID
    const user = await prisma.user.findUnique({
      where: { firebaseUid: appUserId },
      include: {
        profile: {
          select: {
            referredByInfluencerId: true,
          },
        },
      },
    });

    if (!user) {
      logger.warn({ appUserId }, 'User not found for webhook event');
      return res.status(404).json({ error: 'User not found' });
    }

    // Only track if user was referred by an influencer
    if (!user.profile?.referredByInfluencerId) {
      logger.info({ userId: user.id }, 'User not referred by influencer, skipping tracking');
      return res.status(200).json({ message: 'Event received (no influencer tracking)' });
    }

    const influencerId = user.profile.referredByInfluencerId;

    // Handle different event types
    switch (eventType) {
      case 'INITIAL_PURCHASE': {
        // User started trial or subscribed immediately
        const subscriptionStatus = periodType === 'TRIAL' ? 'trial' : 'active';
        const now = new Date();

        // Create or update conversion record
        await prisma.subscriptionConversion.upsert({
          where: {
            userId_influencerId: {
              userId: user.id,
              influencerId,
            },
          },
          update: {
            trialStartDate: periodType === 'TRIAL' ? now : undefined,
            conversionDate: periodType === 'NORMAL' ? now : undefined, // Immediate subscription = conversion
            subscriptionStatus,
            revenueCatEventType: eventType,
            productIdentifier: productId,
          },
          create: {
            userId: user.id,
            influencerId,
            signupDate: now,
            trialStartDate: periodType === 'TRIAL' ? now : undefined,
            conversionDate: periodType === 'NORMAL' ? now : undefined,
            subscriptionStatus,
            revenueCatEventType: eventType,
            productIdentifier: productId,
          },
        });

        logger.info(
          { userId: user.id, influencerId, subscriptionStatus },
          'Conversion tracked: INITIAL_PURCHASE'
        );
        break;
      }

      case 'RENEWAL': {
        // Trial converted to paid, or existing subscription renewed
        const conversion = await prisma.subscriptionConversion.findUnique({
          where: {
            userId_influencerId: {
              userId: user.id,
              influencerId,
            },
          },
        });

        if (conversion) {
          await prisma.subscriptionConversion.update({
            where: { id: conversion.id },
            data: {
              conversionDate: conversion.conversionDate || new Date(), // Set conversion date if not already set
              subscriptionStatus: 'active',
              revenueCatEventType: eventType,
              productIdentifier: productId,
            },
          });

          logger.info(
            { userId: user.id, influencerId },
            'Conversion tracked: RENEWAL (trial -> paid or renewal)'
          );
        }
        break;
      }

      case 'CANCELLATION': {
        // User cancelled subscription
        const conversion = await prisma.subscriptionConversion.findUnique({
          where: {
            userId_influencerId: {
              userId: user.id,
              influencerId,
            },
          },
        });

        if (conversion) {
          await prisma.subscriptionConversion.update({
            where: { id: conversion.id },
            data: {
              subscriptionStatus: 'cancelled',
              revenueCatEventType: eventType,
            },
          });

          logger.info({ userId: user.id, influencerId }, 'Conversion tracked: CANCELLATION');
        }
        break;
      }

      case 'EXPIRATION': {
        // Subscription expired (trial or paid)
        const conversion = await prisma.subscriptionConversion.findUnique({
          where: {
            userId_influencerId: {
              userId: user.id,
              influencerId,
            },
          },
        });

        if (conversion) {
          await prisma.subscriptionConversion.update({
            where: { id: conversion.id },
            data: {
              subscriptionStatus: 'expired',
              revenueCatEventType: eventType,
            },
          });

          logger.info({ userId: user.id, influencerId }, 'Conversion tracked: EXPIRATION');
        }
        break;
      }

      default:
        logger.info({ eventType }, 'Unhandled RevenueCat event type');
    }

    return res.status(200).json({ message: 'Webhook processed successfully' });
  } catch (error) {
    logger.error({ error }, 'Error processing RevenueCat webhook');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
