import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'noreply@christgrowth.com';
const FROM_NAME = process.env.SENDGRID_FROM_NAME || 'Christ Growth';
const WELCOME_TEMPLATE_ID = process.env.SENDGRID_WELCOME_TEMPLATE_ID || '';

// Initialize SendGrid
sgMail.setApiKey(SENDGRID_API_KEY);

export interface SendTemplatedEmailParams {
  to: string;
  templateId: string;
  dynamicTemplateData: Record<string, any>;
}

export async function sendTemplatedEmail(params: SendTemplatedEmailParams): Promise<void> {
  const { to, templateId, dynamicTemplateData } = params;

  try {
    await sgMail.send({
      to,
      from: {
        email: FROM_EMAIL,
        name: FROM_NAME,
      },
      templateId,
      dynamicTemplateData,
    });

    console.log(`Email sent successfully to ${to} using template ${templateId}`);
  } catch (error) {
    console.error('SendGrid error:', error);
    if (error instanceof Error) {
      throw new Error(`Failed to send email: ${error.message}`);
    }
    throw new Error('Failed to send email');
  }
}

export async function sendWelcomeEmail(to: string, firstName: string): Promise<void> {
  if (!WELCOME_TEMPLATE_ID) {
    console.warn('Welcome template ID not configured, skipping welcome email');
    return;
  }

  await sendTemplatedEmail({
    to,
    templateId: WELCOME_TEMPLATE_ID,
    dynamicTemplateData: {
      subject: 'Welcome to Christ Growth!',
      title: `Welcome, ${firstName}!`,
      main_text: `We're so glad you're here. Christ Growth is a community dedicated to helping you grow in your faith through daily Scripture, prayer, and reflection.<br><br>Start exploring the Bible, connect with others through prayer, and reflect on your spiritual journey.<br><br>May God bless your time with us!`,
    },
  });
}
