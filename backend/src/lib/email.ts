import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'team@christgrowth.com';
const FROM_NAME = process.env.SENDGRID_FROM_NAME || 'Christ Growth';
const WELCOME_TEMPLATE_ID = process.env.SENDGRID_WELCOME_TEMPLATE_ID || '';
const DEFAULT_TEMPLATE_ID = process.env.SENDGRID_DEFAULT_TEMPLATE_ID || WELCOME_TEMPLATE_ID || '';

// Initialize SendGrid
sgMail.setApiKey(SENDGRID_API_KEY);

export interface SendTemplatedEmailParams {
  to: {
    email: string;
    name: string;
  };
  templateId: string;
  dynamicTemplateData: Record<string, any>;
}

export async function sendTemplatedEmail(params: SendTemplatedEmailParams): Promise<void> {
  const { to, templateId, dynamicTemplateData } = params;

  try {
    await sgMail.send({
      to: [to],
      from: {
        email: FROM_EMAIL,
        name: FROM_NAME,
      },
      replyTo: {
        email: FROM_EMAIL,
        name: FROM_NAME,
      },
      templateId,
      dynamicTemplateData,
    });

    console.log(`Email sent successfully to ${to.email} using template ${templateId}`);
  } catch (error) {
    console.error('SendGrid error:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to send email: ${error.message}`);
    }
    throw new Error('Failed to send email');
  }
}

export async function sendWelcomeEmail(email: string, firstName: string): Promise<void> {
  if (!WELCOME_TEMPLATE_ID) {
    console.warn('Welcome template ID not configured, skipping welcome email');
    return;
  }

  await sendTemplatedEmail({
    to: {
      email,
      name: firstName,
    },
    templateId: WELCOME_TEMPLATE_ID,
    dynamicTemplateData: {
      subject: 'Welcome to Christ Growth!',
      title: `We are excited you joined us!`,
      main_text: `<p style='margin: 0; word-break: break-word;'><span style='word-break: break-word;'>We are thrilled to welcome you to the Christ Growth community. We are brand new and we have some exciting features planned for the near future. If you ever need anything at all, please reach out to us at ${FROM_EMAIL}.</span></p>`,
    },
  });
}

export async function sendReporterWarningEmail(email: string, name: string, opts?: { falseCount?: number }): Promise<void> {
  if (!DEFAULT_TEMPLATE_ID) {
    console.warn('Default template ID not configured, skipping reporter warning email');
    return;
  }

  const countText = opts?.falseCount && opts.falseCount > 0
    ? ` We’ve noticed ${opts.falseCount} report${opts.falseCount === 1 ? '' : 's'} that were dismissed in review.`
    : '';

  await sendTemplatedEmail({
    to: { email, name },
    templateId: DEFAULT_TEMPLATE_ID,
    dynamicTemplateData: {
      subject: 'Please review our reporting guidelines',
      title: 'A quick note about reporting',
      main_text: `<p style='margin:0;word-break:break-word;'>Thank you for helping keep Christ Growth healthy. We want reports to focus on clear issues (e.g., explicit content, scams, harassment). ${countText} If you’re unsure, it’s okay not to report. If you have questions, reply to this email and we’ll be glad to help.</p>`,
    },
  });
}

export async function sendPrayerBanEmail(email: string, name: string, opts?: { reason?: string }): Promise<void> {
  if (!DEFAULT_TEMPLATE_ID) {
    console.warn('Default template ID not configured, skipping ban email');
    return;
  }

  const reasonText = opts?.reason ? `<p style='margin:0 0 8px 0;word-break:break-word;'><strong>Reason:</strong> ${opts.reason}</p>` : '';

  await sendTemplatedEmail({
    to: { email, name },
    templateId: DEFAULT_TEMPLATE_ID,
    dynamicTemplateData: {
      subject: 'Your prayer access is temporarily suspended',
      title: 'Prayer Feature Suspended',
      main_text: `${reasonText}<p style='margin:0;word-break:break-word;'>For now, you won’t be able to create prayer requests or pray for others within the app. If you believe this was a mistake, please reply to this email and we’ll review promptly. We appreciate your heart to build up the body of Christ.</p>`,
    },
  });
}

export async function sendPrayerUnbanEmail(email: string, name: string): Promise<void> {
  if (!DEFAULT_TEMPLATE_ID) {
    console.warn('Default template ID not configured, skipping unban email');
    return;
  }

  await sendTemplatedEmail({
    to: { email, name },
    templateId: DEFAULT_TEMPLATE_ID,
    dynamicTemplateData: {
      subject: 'Your prayer access has been restored',
      title: 'Welcome back to Prayer',
      main_text: `<p style='margin:0;word-break:break-word;'>Your access to create prayer requests and pray for others has been restored. Thank you for partnering with us to keep Christ Growth a safe, encouraging place for everyone.</p>`,
    },
  });
}

export async function sendPrayerMessageEmail(email: string, name: string, opts: { message: string }) {
  if (!DEFAULT_TEMPLATE_ID) {
    console.warn('Default template ID not configured, skipping prayer message email');
    return;
  }

  await sendTemplatedEmail({
    to: { email, name },
    templateId: DEFAULT_TEMPLATE_ID,
    dynamicTemplateData: {
      subject: 'Someone prayed for you',
      title: 'You have a new encouragement',
      main_text: `<p style='margin:0;word-break:break-word;'>Someone prayed for you and left a note:</p><p style='margin:8px 0 0 0;word-break:break-word;'><em>${opts.message}</em></p><p style='margin:12px 0 0 0;word-break:break-word;'>Open Christ Growth to read your message.</p>`,
    },
  });
}
