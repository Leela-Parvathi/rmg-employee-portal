import nodemailer from 'nodemailer';

export function isEmailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && (process.env.SMTP_FROM || process.env.SMTP_USER));
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function createMailTransport() {
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  const secure = port === 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    // Never send mail credentials over an unencrypted connection
    requireTLS: Boolean(user) && !secure,
    auth: user ? { user, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function getPortalOrigin(): string {
  return (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').replace(/\/$/, '');
}

export async function sendLoginDetails(params: {
  to: string;
  name: string;
  password: string;
}): Promise<void> {
  if (!isEmailConfigured()) {
    throw new Error('Email is not set up');
  }

  const transport = createMailTransport();
  const loginUrl = `${getPortalOrigin()}/login`;
  const { to, name, password } = params;

  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: 'Your RMG Portal login details',
    text: [
      `Hello ${name},`,
      '',
      'Your RMG Portal account is ready.',
      '',
      `Login page: ${loginUrl}`,
      `Email: ${to}`,
      `Password: ${password}`,
      '',
      'Please keep this password private.',
      'If you did not expect this email, contact RMG.',
    ].join('\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1e293b">
<p>Hello ${escapeHtml(name)},</p>
<p>Your RMG Portal account is ready.</p>
<p>Email: <strong>${escapeHtml(to)}</strong><br>Password: <strong>${escapeHtml(password)}</strong></p>
<p><a href="${escapeHtml(loginUrl)}" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Log in to RMG Portal</a></p>
<p>Or open: ${escapeHtml(loginUrl)}</p>
<p>Please keep this password private. If you did not expect this email, contact RMG.</p>
</div>`,
  });
}

export async function sendInterviewScheduledEmail(params: {
  to: string;
  name: string;
  projectName: string;
  roleTitle?: string | null;
  interviewDate: Date | null;
  requirements?: string | null;
}): Promise<void> {
  if (!isEmailConfigured()) return;

  const transport = createMailTransport();
  const { to, name, projectName, roleTitle, interviewDate, requirements } = params;
  const dateText = interviewDate
    ? interviewDate.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'To be confirmed';

  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: `Interview Scheduled: ${projectName}`,
    text: [
      `Hello ${name},`,
      '',
      'An interview has been scheduled for you.',
      '',
      `Project: ${projectName}`,
      ...(roleTitle ? [`Role: ${roleTitle}`] : []),
      `Date & Time: ${dateText}`,
      ...(requirements ? [`Requirements: ${requirements}`] : []),
    ].join('\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1e293b">
<p>Hello ${escapeHtml(name)},</p>
<p>An interview has been scheduled for you.</p>
<p><strong>Project:</strong> ${escapeHtml(projectName)}${
      roleTitle ? `<br><strong>Role:</strong> ${escapeHtml(roleTitle)}` : ''
    }<br>
<strong>Date &amp; Time:</strong> ${escapeHtml(dateText)}${
      requirements ? `<br><strong>Requirements:</strong> ${escapeHtml(requirements)}` : ''
    }</p>
</div>`,
  });
}

export async function sendInterviewResultEmail(params: {
  to: string;
  name: string;
  projectName: string;
  roleTitle?: string | null;
  result: 'SELECTED' | 'REJECTED';
  managerName?: string | null;
}): Promise<void> {
  if (!isEmailConfigured()) return;

  const transport = createMailTransport();
  const portalUrl = `${getPortalOrigin()}/interviews`;
  const { to, name, projectName, roleTitle, result, managerName } = params;
  const isSelected = result === 'SELECTED';

  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: `Interview Result (${isSelected ? 'Selected' : 'Not Selected'}): ${projectName}`,
    text: isSelected
      ? [
          `Hello ${name},`,
          '',
          'Congratulations! Your interview result has been updated.',
          '',
          'Result: Selected',
          `Project: ${projectName}`,
          ...(roleTitle ? [`Role: ${roleTitle}`] : []),
          `Manager: ${managerName || 'Will be shared by RMG'}`,
          '',
          `You can view your updated status in the RMG Portal: ${portalUrl}`,
        ].join('\n')
      : [
          `Hello ${name},`,
          '',
          'Your interview result has been updated.',
          '',
          'Result: Not Selected',
          `Project: ${projectName}`,
          ...(roleTitle ? [`Role: ${roleTitle}`] : []),
          '',
          `Please check the RMG Portal for upcoming opportunities: ${portalUrl}`,
        ].join('\n'),
    html: isSelected
      ? `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1e293b">
<p>Hello ${escapeHtml(name)},</p>
<p>Congratulations! Your interview result has been updated.</p>
<p><strong>Result:</strong> Selected<br>
<strong>Project:</strong> ${escapeHtml(projectName)}${
          roleTitle ? `<br><strong>Role:</strong> ${escapeHtml(roleTitle)}` : ''
        }<br>
<strong>Manager:</strong> ${escapeHtml(managerName || 'Will be shared by RMG')}</p>
<p><a href="${escapeHtml(portalUrl)}" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Open RMG Portal</a></p>
</div>`
      : `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1e293b">
<p>Hello ${escapeHtml(name)},</p>
<p>Your interview result has been updated.</p>
<p><strong>Result:</strong> Not Selected<br>
<strong>Project:</strong> ${escapeHtml(projectName)}${
          roleTitle ? `<br><strong>Role:</strong> ${escapeHtml(roleTitle)}` : ''
        }</p>
<p>Please check the RMG Portal for upcoming project opportunities.</p>
<p><a href="${escapeHtml(portalUrl)}" style="background:#4f46e5;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">Open RMG Portal</a></p>
</div>`,
  });
}
