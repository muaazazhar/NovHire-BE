/**
 * Branded HTML email templates for NovaHire (Novalith Labs).
 * Colors align with the shared design system: primary #2563EB, ink #0F172A.
 */

const BRAND = {
  primary: '#2563EB',
  primaryHover: '#1D4ED8',
  ink: '#0F172A',
  muted: '#64748B',
  border: '#E2E8F0',
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  success: '#10B981',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(options: {
  preheader: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const cta =
    options.ctaLabel && options.ctaUrl
      ? `
      <tr>
        <td style="padding: 8px 0 28px;">
          <a href="${escapeHtml(options.ctaUrl)}"
             style="display:inline-block;background:${BRAND.primary};color:#ffffff;font-family:Inter,Helvetica,Arial,sans-serif;font-size:15px;font-weight:600;text-decoration:none;padding:12px 22px;border-radius:8px;">
            ${escapeHtml(options.ctaLabel)}
          </a>
        </td>
      </tr>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(options.title)}</title>
</head>
<body style="margin:0;padding:0;background:${BRAND.bg};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(options.preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${BRAND.bg};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:${BRAND.surface};border:1px solid ${BRAND.border};border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 12px;border-bottom:1px solid ${BRAND.border};">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:36px;height:36px;border-radius:8px;background:${BRAND.primary};color:#fff;font-family:Manrope,Inter,Helvetica,Arial,sans-serif;font-weight:700;font-size:14px;text-align:center;line-height:36px;">N</td>
                  <td style="padding-left:12px;font-family:Manrope,Inter,Helvetica,Arial,sans-serif;font-size:18px;font-weight:700;color:${BRAND.ink};letter-spacing:-0.02em;">NovaHire</td>
                </tr>
              </table>
              <p style="margin:6px 0 0;font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;color:${BRAND.muted};">by Novalith Labs</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 8px;font-family:Manrope,Inter,Helvetica,Arial,sans-serif;font-size:22px;font-weight:700;color:${BRAND.ink};letter-spacing:-0.02em;">
              ${escapeHtml(options.title)}
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:${BRAND.muted};">
              ${options.bodyHtml}
            </td>
          </tr>
          ${cta}
          <tr>
            <td style="padding:8px 32px 28px;font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.5;color:${BRAND.muted};">
              If the button doesn’t work, copy and paste this link into your browser:<br />
              ${
                options.ctaUrl
                  ? `<a href="${escapeHtml(options.ctaUrl)}" style="color:${BRAND.primary};word-break:break-all;">${escapeHtml(options.ctaUrl)}</a>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px 24px;border-top:1px solid ${BRAND.border};font-family:Inter,Helvetica,Arial,sans-serif;font-size:12px;color:${BRAND.muted};">
              © ${new Date().getFullYear()} Novalith Labs · NovaHire<br />
              You’re receiving this because you have a NovaHire account.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function verificationEmailTemplate(params: {
  firstName: string;
  verifyUrl: string;
}): { subject: string; html: string; text: string } {
  const firstName = escapeHtml(params.firstName || 'there');
  return {
    subject: 'Verify your NovaHire email',
    html: layout({
      preheader: 'Confirm your email to activate your NovaHire account.',
      title: 'Verify your email',
      bodyHtml: `<p style="margin:0 0 16px;color:${BRAND.ink};">Hi ${firstName},</p>
        <p style="margin:0 0 16px;">Welcome to NovaHire. Confirm your email address to activate your account and start applying or hiring.</p>
        <p style="margin:0 0 8px;">This link expires in 24 hours.</p>`,
      ctaLabel: 'Verify email',
      ctaUrl: params.verifyUrl,
    }),
    text: `Hi ${params.firstName || 'there'},\n\nWelcome to NovaHire. Verify your email:\n${params.verifyUrl}\n\nThis link expires in 24 hours.\n\n— Novalith Labs`,
  };
}

export function passwordResetEmailTemplate(params: {
  firstName: string;
  resetUrl: string;
}): { subject: string; html: string; text: string } {
  const firstName = escapeHtml(params.firstName || 'there');
  return {
    subject: 'Reset your NovaHire password',
    html: layout({
      preheader: 'Reset your NovaHire password securely.',
      title: 'Reset your password',
      bodyHtml: `<p style="margin:0 0 16px;color:${BRAND.ink};">Hi ${firstName},</p>
        <p style="margin:0 0 16px;">We received a request to reset your NovaHire password. Use the button below to choose a new one.</p>
        <p style="margin:0 0 8px;">This link expires in 1 hour. If you didn’t ask for this, you can ignore this email.</p>`,
      ctaLabel: 'Reset password',
      ctaUrl: params.resetUrl,
    }),
    text: `Hi ${params.firstName || 'there'},\n\nReset your NovaHire password:\n${params.resetUrl}\n\nThis link expires in 1 hour.\n\n— Novalith Labs`,
  };
}

export function welcomeEmailTemplate(params: {
  firstName: string;
  dashboardUrl: string;
}): { subject: string; html: string; text: string } {
  const firstName = escapeHtml(params.firstName || 'there');
  return {
    subject: 'Welcome to NovaHire',
    html: layout({
      preheader: 'Your NovaHire account is ready.',
      title: 'You’re verified',
      bodyHtml: `<p style="margin:0 0 16px;color:${BRAND.ink};">Hi ${firstName},</p>
        <p style="margin:0 0 16px;">Your email is confirmed. You’re all set to use NovaHire — browse roles, apply, or manage your hiring pipeline.</p>
        <p style="margin:0 0 8px;color:${BRAND.success};font-weight:600;">Account status: Active</p>`,
      ctaLabel: 'Open NovaHire',
      ctaUrl: params.dashboardUrl,
    }),
    text: `Hi ${params.firstName || 'there'},\n\nYour NovaHire email is verified. Open the app: ${params.dashboardUrl}\n\n— Novalith Labs`,
  };
}
