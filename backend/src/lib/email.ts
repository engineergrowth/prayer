import sgMail from '@sendgrid/mail';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'team@christgrowth.com';
const FROM_NAME = process.env.SENDGRID_FROM_NAME || 'Christ Growth';
const WELCOME_TEMPLATE_ID = process.env.SENDGRID_WELCOME_TEMPLATE_ID || '';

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
