/**
 * Seed-friendly default email templates.
 * Use with prisma seeding: upsert by `slug`.
 */
export type EmailTemplateSeed = {
  name: string;
  slug: string;
  subject: string;
  bodyHtml: string;
  bodyText?: string;
  variables: string[];
  isActive: boolean;
};

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplateSeed[] = [
  {
    name: 'Welcome Email',
    slug: 'welcome',
    subject: 'Welcome to NovaHire, {{firstName}}!',
    bodyHtml:
      '<p>Hi {{firstName}},</p><p>Welcome to NovaHire. Your account ({{email}}) is ready.</p>',
    bodyText:
      'Hi {{firstName}}, Welcome to NovaHire. Your account ({{email}}) is ready.',
    variables: ['firstName', 'email'],
    isActive: true,
  },
  {
    name: 'Email Verification',
    slug: 'email-verification',
    subject: 'Verify your NovaHire email',
    bodyHtml:
      '<p>Hi {{firstName}},</p><p>Please verify your email by visiting <a href="{{verifyUrl}}">{{verifyUrl}}</a>.</p>',
    bodyText:
      'Hi {{firstName}}, Please verify your email by visiting {{verifyUrl}}.',
    variables: ['firstName', 'verifyUrl'],
    isActive: true,
  },
  {
    name: 'Password Reset',
    slug: 'password-reset',
    subject: 'Reset your NovaHire password',
    bodyHtml:
      '<p>Hi {{firstName}},</p><p>Reset your password here: <a href="{{resetUrl}}">{{resetUrl}}</a>.</p>',
    bodyText: 'Hi {{firstName}}, Reset your password here: {{resetUrl}}.',
    variables: ['firstName', 'resetUrl'],
    isActive: true,
  },
  {
    name: 'Application Received',
    slug: 'application-received',
    subject: 'We received your application for {{jobTitle}}',
    bodyHtml:
      '<p>Hi {{firstName}},</p><p>Thanks for applying to {{jobTitle}} at {{companyName}}.</p>',
    bodyText:
      'Hi {{firstName}}, Thanks for applying to {{jobTitle}} at {{companyName}}.',
    variables: ['firstName', 'jobTitle', 'companyName'],
    isActive: true,
  },
  {
    name: 'Interview Invitation',
    slug: 'interview-invitation',
    subject: 'Interview invitation: {{jobTitle}}',
    bodyHtml:
      '<p>Hi {{firstName}},</p><p>You are invited to interview for {{jobTitle}} on {{interviewDate}}.</p><p>{{meetingLink}}</p>',
    bodyText:
      'Hi {{firstName}}, You are invited to interview for {{jobTitle}} on {{interviewDate}}. {{meetingLink}}',
    variables: ['firstName', 'jobTitle', 'interviewDate', 'meetingLink'],
    isActive: true,
  },
];
