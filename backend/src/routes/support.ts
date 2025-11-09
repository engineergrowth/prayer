import { Router } from 'express';
import { z } from 'zod';
import { authenticateToken } from '../middleware/auth';
import { ValidationError } from '../middleware/errorHandler';
import { sendTemplatedEmail } from '../lib/email';

const router = Router();

const createTicketSchema = z.object({
  category: z.enum(['Feature Request', 'Bug Report', 'Report Inappropriate Content', 'General Question']),
  subject: z.string().min(3).max(120),
  description: z.string().min(10).max(2000),
  email: z.string().email().optional(),
});

router.post('/tickets', authenticateToken, async (req, res, next) => {
  try {
    const parsed = createTicketSchema.parse(req.body);

    const toAddress = 'support@christgrowth.com';

    const userEmail = parsed.email || req.user?.email || 'unknown@unknown.com';
    const userName = req.user?.displayName || 'Christ Growth User';

    const subject = `[${parsed.category}] ${parsed.subject}`;
    const title = 'New Support/Feedback Submission';
    const mainText = `
      <p style='margin:0 0 10px 0'>Category: <strong>${parsed.category}</strong></p>
      <p style='margin:0 0 10px 0'>From: <strong>${userName}</strong> (${userEmail})</p>
      <p style='margin:0 0 4px 0'>Subject:</p>
      <p style='margin:0 0 12px 0'><strong>${parsed.subject}</strong></p>
      <p style='margin:0 0 4px 0'>Description:</p>
      <p style='white-space:pre-wrap;line-height:1.5;margin:0'>${parsed.description}</p>
    `;

    await sendTemplatedEmail({
      to: { email: toAddress, name: 'Christ Growth Support' },
      templateId: process.env.SENDGRID_DEFAULT_TEMPLATE_ID || process.env.SENDGRID_WELCOME_TEMPLATE_ID || '',
      dynamicTemplateData: {
        subject,
        title,
        main_text: mainText,
      },
    });

    res.status(201).json({ message: 'Support ticket submitted' });
  } catch (error) {
    if (error instanceof z.ZodError) {
      next(new ValidationError('Invalid input data', error.errors[0]?.path.join('.')));
      return;
    }
    next(error);
  }
});

export { router as supportRoutes };

