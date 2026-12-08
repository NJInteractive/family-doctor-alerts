// Email sending for Family Doctor Alerts.
//
// Sends through the DEDICATED Family Doctor Alerts Gmail account via SMTP
// (smtp.gmail.com). That account does NOT exist yet — Angad is creating it.
// Until GMAIL_SMTP_USER / GMAIL_SMTP_APP_PASSWORD / MAIL_FROM are set, every
// send is refused honestly (nothing is sent, nothing is faked) and alert
// emails stay queued in the database (see lib/alerts.ts).
//
// Setup for the dedicated account (do this in the account itself, not here):
//   1. Create the Gmail account (e.g. familydoctoralerts@gmail.com).
//   2. Turn on 2-Step Verification.
//   3. Create an App Password: Google Account > Security > App passwords.
//   4. Put the address in GMAIL_SMTP_USER and MAIL_FROM, the 16-character
//      app password in GMAIL_SMTP_APP_PASSWORD.
// DO NOT use a personal Gmail account here. Do NOT send real email from
// this task — the mailer is only wired up, never invoked, until configured.

import nodemailer from 'nodemailer';

export function isMailerConfigured(): boolean {
  return Boolean(
    process.env.GMAIL_SMTP_USER &&
      process.env.GMAIL_SMTP_APP_PASSWORD &&
      process.env.MAIL_FROM,
  );
}

export interface SendResult {
  sent: boolean;
  reason?: string;
}

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (!isMailerConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: process.env.GMAIL_SMTP_USER,
        pass: process.env.GMAIL_SMTP_APP_PASSWORD,
      },
    });
  }
  return transporter;
}

export interface AlertEmailInput {
  to: string;
  clinicName: string;
  clinicArea: string;
  unsubscribeUrl: string;
}

/** The "a spot opened" alert email. One email per status change, no
 *  newsletters, no marketing. Every alert carries a one-tap unsubscribe. */
export async function sendAlertEmail(input: AlertEmailInput): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `${input.clinicName} is accepting new patients — Family Doctor Alerts`;
  const text = [
    `Good news — ${input.clinicName} (${input.clinicArea}) is accepting new patients.`,
    '',
    'This is the one alert you asked for. The clinic reviews every request itself',
    'and decides who to invite — joining this list does not guarantee a doctor,',
    'and we never share your email with the clinic unless you choose to apply.',
    '',
    `To stop these alerts, unsubscribe in one tap: ${input.unsubscribeUrl}`,
    '',
    '— Family Doctor Alerts',
    'This is an automated alert. Please do not reply to this email.',
  ].join('\n');
  const html = `<p>Good news — <strong>${escapeHtml(input.clinicName)}</strong> (${escapeHtml(input.clinicArea)}) is accepting new patients.</p>
<p>This is the one alert you asked for. The clinic reviews every request itself and decides who to invite — joining this list does not guarantee a doctor, and we never share your email with the clinic unless you choose to apply.</p>
<p><a href="${escapeHtml(input.unsubscribeUrl)}">Unsubscribe from these alerts</a> (one tap, no login).</p>
<p>— Family Doctor Alerts<br><small>This is an automated alert. Please do not reply to this email.</small></p>`;
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Confirmation email sent right after someone signs up for alerts. */
export async function sendConfirmationEmail(input: {
  to: string;
  clinicName: string;
  unsubscribeUrl: string;
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `You're on the list — Family Doctor Alerts`;
  const text = [
    `You're on the list for ${input.clinicName}.`,
    '',
    "We'll send you one email when that clinic starts accepting new patients.",
    'No newsletters, no spam. Unsubscribe in one tap, any time.',
    '',
    `Unsubscribe: ${input.unsubscribeUrl}`,
    '',
    '— Family Doctor Alerts',
  ].join('\n');
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
    });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] confirmation send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
