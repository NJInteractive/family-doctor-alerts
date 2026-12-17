// Email sending for Family Doctor Alerts.
//
// Sends via SMTP (smtp.gmail.com) using the account in GMAIL_SMTP_USER with
// an App Password. As of Dec 14, 2026 that is Angad's existing Gmail
// (angad0908@gmail.com) as a temporary test sender; the planned pre-launch
// switch is a Zoho mailbox on @familydoctoralerts.ca, which also means
// changing the SMTP host below. Until GMAIL_SMTP_USER /
// GMAIL_SMTP_APP_PASSWORD / MAIL_FROM are set, every send is refused
// honestly (nothing is sent, nothing is faked) and alert emails stay
// queued in the database (see lib/alerts.ts).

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


/** Native unsubscribe button in Gmail/Apple Mail: one-click POST target. */
function listUnsubscribeHeaders(unsubscribeUrl: string) {
  const apiUrl = unsubscribeUrl.replace('/alerts/unsubscribe', '/api/alerts/unsubscribe');
  return {
    'List-Unsubscribe': `<${apiUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}

/** The "a spot opened" alert email. One email per status change, no
 *  newsletters, no marketing. Every alert carries a one-tap unsubscribe. */
export async function sendAlertEmail(input: AlertEmailInput): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `${input.clinicName} is accepting new patients | Family Doctor Alerts`;
  const text = [
    `Good news, ${input.clinicName} (${input.clinicArea}) is accepting new patients.`,
    '',
    'This is the one alert you asked for. The clinic reviews every request itself',
    'and decides who to invite, joining this list does not guarantee a doctor,',
    'and we never share your email with the clinic unless you choose to apply.',
    '',
    `To stop these alerts, unsubscribe in one tap: ${input.unsubscribeUrl}`,
    '',
    'Family Doctor Alerts',
    'This is an automated alert. Please do not reply to this email.',
  ].join('\n');
  const html = `<p>Good news, <strong>${escapeHtml(input.clinicName)}</strong> (${escapeHtml(input.clinicArea)}) is accepting new patients.</p>
<p>This is the one alert you asked for. The clinic reviews every request itself and decides who to invite, joining this list does not guarantee a doctor, and we never share your email with the clinic unless you choose to apply.</p>
<p><a href="${escapeHtml(input.unsubscribeUrl)}">Unsubscribe from these alerts</a> (one tap, no login).</p>
<p>Family Doctor Alerts<br><small>This is an automated alert. Please do not reply to this email.</small></p>`;
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
      html,
      headers: listUnsubscribeHeaders(input.unsubscribeUrl),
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
  const subject = `You're on the list | Family Doctor Alerts`;
  const text = [
    `You're on the list for ${input.clinicName}.`,
    '',
    "We'll send you an email when that clinic starts accepting new patients.",
    'No newsletters, no spam. Unsubscribe in one tap, any time.',
    '',
    `Unsubscribe: ${input.unsubscribeUrl}`,
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = `<p>You're on the list for <strong>${escapeHtml(input.clinicName)}</strong>.</p>
<p>We'll send you an email when that clinic starts accepting new patients. No newsletters, no spam.</p>
<p><a href="${escapeHtml(input.unsubscribeUrl)}">Unsubscribe from these alerts</a> (one tap, no login).</p>
<p>Family Doctor Alerts</p>`;
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
      html,
      headers: listUnsubscribeHeaders(input.unsubscribeUrl),
    });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] confirmation send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Notification to a clinic that a patient requested to join through the
 *  site. The patient consented to sharing their contact details with this
 *  clinic. This email is the attribution moment: the clinic sees the
 *  patient came from Family Doctor Alerts. */
export async function sendRequestNotificationEmail(input: {
  to: string;
  clinicName: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string | null;
  postalArea: string;
  preferredLanguage: string;
  householdSize: string;
  doctorPreference: string;
  portalUrl: string;
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `New patient request for ${input.clinicName} | Family Doctor Alerts`;
  const contactLines = [
    `Name: ${input.patientName}`,
    `Email: ${input.patientEmail}`,
    ...(input.patientPhone ? [`Phone: ${input.patientPhone}`] : []),
    `Postal code area: ${input.postalArea}`,
    `Preferred language: ${input.preferredLanguage}`,
    `Household: ${input.householdSize}`,
    `Doctor preference: ${input.doctorPreference}`,
  ];
  const text = [
    `A patient asked to join ${input.clinicName} through Family Doctor Alerts.`,
    '',
    ...contactLines,
    '',
    'Your team reviews every request and decides who to invite, waitlist,',
    'or decline. Mark the outcome in your clinic portal so your monthly',
    `numbers stay accurate: ${input.portalUrl}`,
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = `<p>A patient asked to join <strong>${escapeHtml(input.clinicName)}</strong> through Family Doctor Alerts.</p>
<p>${contactLines.map(escapeHtml).join('<br>')}</p>
<p>Your team reviews every request and decides who to invite, waitlist, or decline. Mark the outcome in your <a href="${escapeHtml(input.portalUrl)}">clinic portal</a> so your monthly numbers stay accurate.</p>
<p>Family Doctor Alerts</p>`;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to: input.to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] request notification send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Confirmation to a patient right after they request to join a clinic. */
export async function sendRequestConfirmationEmail(input: {
  to: string;
  clinicName: string;
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `Your request to ${input.clinicName} | Family Doctor Alerts`;
  const text = [
    `Your request to join ${input.clinicName} has been sent.`,
    '',
    'The clinic reviews every request itself and decides who to invite,',
    'waitlist, or decline. We will email you as soon as the clinic',
    'responds. Sending a request does not guarantee a doctor.',
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = `<p>Your request to join <strong>${escapeHtml(input.clinicName)}</strong> has been sent.</p>
<p>The clinic reviews every request itself and decides who to invite, waitlist, or decline. We will email you as soon as the clinic responds. Sending a request does not guarantee a doctor.</p>
<p>Family Doctor Alerts</p>`;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to: input.to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] request confirmation send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Owner notification when a clinic claim is paid and waiting for
 *  verification. Goes to OWNER_EMAIL, falling back to the sending mailbox
 *  (the owner's own address during testing). */
export async function sendClaimNotificationEmail(input: {
  clinicName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  isExistingListing: boolean;
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const to = process.env.OWNER_EMAIL ?? process.env.GMAIL_SMTP_USER;
  if (!to) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `Clinic claim to verify: ${input.clinicName} | Family Doctor Alerts`;
  const text = [
    `${input.clinicName} has claimed ${input.isExistingListing ? 'its listing' : 'a new listing'} and completed checkout.`,
    '',
    `Contact: ${input.contactName}`,
    `Email: ${input.contactEmail}`,
    `Phone: ${input.contactPhone}`,
    '',
    'Verify it is really the clinic before switching on the Verified',
    'badge and portal login. The 60-day free trial is already running.',
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = `<p><strong>${escapeHtml(input.clinicName)}</strong> has claimed ${input.isExistingListing ? 'its listing' : 'a new listing'} and completed checkout.</p>
<p>Contact: ${escapeHtml(input.contactName)}<br>Email: ${escapeHtml(input.contactEmail)}<br>Phone: ${escapeHtml(input.contactPhone)}</p>
<p>Verify it is really the clinic before switching on the Verified badge and portal login. The 60-day free trial is already running.</p>
<p>Family Doctor Alerts</p>`;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] claim notification send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Confirmation to the claiming clinic: checkout done, verification next,
 *  login details follow once verified. */
export async function sendClaimConfirmationEmail(input: {
  to: string;
  clinicName: string;
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `Claim received for ${input.clinicName} | Family Doctor Alerts`;
  const text = [
    `Thanks for claiming ${input.clinicName} on Family Doctor Alerts.`,
    '',
    'Your 2-month free Verified pilot has started and nothing was charged',
    'today. Before your Verified badge and clinic login go live, we',
    'verify every claim, usually within one business day. We may call',
    'the clinic to confirm.',
    '',
    'Once verified, we will email your login details so you can set your',
    'status and start receiving patient requests.',
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = `<p>Thanks for claiming <strong>${escapeHtml(input.clinicName)}</strong> on Family Doctor Alerts.</p>
<p>Your 2-month free Verified pilot has started and nothing was charged today. Before your Verified badge and clinic login go live, we verify every claim, usually within one business day. We may call the clinic to confirm.</p>
<p>Once verified, we will email your login details so you can set your status and start receiving patient requests.</p>
<p>Family Doctor Alerts</p>`;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to: input.to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] claim confirmation send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Monthly numbers email to a Verified clinic: patient requests received
 *  through the site, patients waiting for alerts, alerts sent. This is the
 *  renewal evidence, so it stays factual and short. */
export async function sendMonthlyReportEmail(input: {
  to: string;
  clinicName: string;
  monthLabel: string;
  requestsLastMonth: number;
  requestsTotal: number;
  alertSubscribers: number;
  alertsSentLastMonth: number;
  portalUrl: string;
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const subject = `Your ${input.monthLabel} numbers | Family Doctor Alerts`;
  const lines = [
    `Patient requests through Family Doctor Alerts in ${input.monthLabel}: ${input.requestsLastMonth}`,
    `Patient requests all time: ${input.requestsTotal}`,
    `Patients waiting for an alert from your clinic: ${input.alertSubscribers}`,
    `Alert emails sent for your clinic in ${input.monthLabel}: ${input.alertsSentLastMonth}`,
  ];
  const text = [
    `Here are the ${input.monthLabel} numbers for ${input.clinicName}.`,
    '',
    ...lines,
    '',
    `See the details any time in your clinic portal: ${input.portalUrl}`,
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = `<p>Here are the ${escapeHtml(input.monthLabel)} numbers for <strong>${escapeHtml(input.clinicName)}</strong>.</p>
<p>${lines.map(escapeHtml).join('<br>')}</p>
<p>See the details any time in your <a href="${escapeHtml(input.portalUrl)}">clinic portal</a>.</p>
<p>Family Doctor Alerts</p>`;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to: input.to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] monthly report send failed:', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Outcome email to a patient when the clinic invites, waitlists or
 *  declines their request. Sent by us the moment the clinic marks the
 *  outcome in the portal, so the patient never sits in silence. The invite
 *  tells the patient to contact the clinic directly (phone + next steps);
 *  it does not invite email replies, which the clinic may never see. */
export async function sendRequestOutcomeEmail(input: {
  to: string;
  clinicName: string;
  clinicArea: string;
  clinicAddress: string;
  clinicPhone: string | null;
  nextSteps: string | null;
  outcome: 'invited' | 'waitlisted' | 'declined';
}): Promise<SendResult> {
  const t = getTransporter();
  if (!t) {
    return { sent: false, reason: 'mailer_not_configured' };
  }
  const clinicLine = `${input.clinicName} (${input.clinicArea})`;
  let subject: string;
  let paragraphs: string[];
  if (input.outcome === 'invited') {
    subject = `${input.clinicName} would like to invite you | Family Doctor Alerts`;
    paragraphs = [
      `Good news. ${clinicLine} reviewed your request and would like to invite you to enrol as a patient.`,
      ...(input.nextSteps
        ? [`Next steps from the clinic: ${input.nextSteps}`]
        : ['The clinic will contact you directly with next steps.']),
      `Clinic address: ${input.clinicAddress}${
        input.clinicPhone ? `. Clinic phone: ${input.clinicPhone}` : ''
      }`,
    ];
  } else if (input.outcome === 'waitlisted') {
    subject = `Your request to ${input.clinicName} | Family Doctor Alerts`;
    paragraphs = [
      `${clinicLine} reviewed your request and has placed you on their waitlist.`,
      'If a spot opens, the clinic will contact you directly. There is nothing you need to do, and you are free to keep looking at other clinics in the meantime.',
    ];
  } else {
    subject = `Your request to ${input.clinicName} | Family Doctor Alerts`;
    paragraphs = [
      `${clinicLine} reviewed your request and cannot take you on right now. Clinics decide based on their scope and capacity, and this is not a reflection on you.`,
      'You can keep searching for clinics accepting new patients, and sign up for an alert so we email you when a clinic near you starts accepting.',
    ];
  }
  const text = [...paragraphs, '', 'Family Doctor Alerts'].join('\n\n');
  const html = paragraphs
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('\n')
    .concat('\n<p>Family Doctor Alerts</p>');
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
    console.error('[mailer] outcome send failed:', err);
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

/** Sent about a week before a clinic's free trial ends, before any charge
 *  (Angad's check-in promise, Dec 15, 2026). */
export async function sendTrialEndingEmail(input: {
  to: string;
  clinicName: string;
  trialEndDate: string;
  monthlyFee: string;
}): Promise<SendResult> {
  const transporter = getTransporter();
  if (!transporter) return { sent: false, reason: 'mailer_not_configured' };
  const subject = `Your free trial ends ${input.trialEndDate}: happy to continue?`;
  const text = [
    `Hi ${input.clinicName} team,`,
    '',
    `Your 60-day free Verified trial ends on ${input.trialEndDate}. Before any charge, we wanted to check: are you happy with how it is going?`,
    '',
    `If yes, you do not need to do anything. Your first monthly fee of ${input.monthlyFee} will bill to the card on file when the trial ends, and monthly after that until you cancel.`,
    '',
    'If it is not working for you, reply to this email and tell us why, or cancel anytime and no charge will be made. If you saw no value in the trial, ask us about extending it.',
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = [
    `<p>Hi ${input.clinicName} team,</p>`,
    `<p>Your 60-day free Verified trial ends on <strong>${input.trialEndDate}</strong>. Before any charge, we wanted to check: are you happy with how it is going?</p>`,
    `<p>If yes, you do not need to do anything. Your first monthly fee of ${input.monthlyFee} will bill to the card on file when the trial ends, and monthly after that until you cancel.</p>`,
    '<p>If it is not working for you, reply to this email and tell us why, or cancel anytime and no charge will be made. If you saw no value in the trial, ask us about extending it.</p>',
    '<p>Family Doctor Alerts</p>',
  ].join('\n');
  try {
    await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] trial-ending email failed', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Invite email after a claim is verified: clinic sets its own password. */
export async function sendClinicInviteEmail(input: {
  to: string;
  clinicName: string;
  inviteUrl: string;
}): Promise<SendResult> {
  const transporter = getTransporter();
  if (!transporter) return { sent: false, reason: 'mailer_not_configured' };
  const subject = `Your Verified listing is live: set your password | Family Doctor Alerts`;
  const text = [
    `Good news, ${input.clinicName} is verified and your Verified listing is live.`,
    '',
    'Set your clinic portal password here:',
    input.inviteUrl,
    '',
    'In the portal you can set your status (Accepting, Waitlist, or Paused), review patient requests, and see how many patients reached you through the site.',
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = [
    `<p>Good news, <strong>${input.clinicName}</strong> is verified and your Verified listing is live.</p>`,
    `<p><a href="${input.inviteUrl}">Set your clinic portal password</a></p>`,
    '<p>In the portal you can set your status (Accepting, Waitlist, or Paused), review patient requests, and see how many patients reached you through the site.</p>',
    '<p>Family Doctor Alerts</p>',
  ].join('\n');
  try {
    await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] clinic invite failed', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Verified note when the contact email already has a portal login
 *  (second location, or existing account): no invite, existing password. */
export async function sendClinicVerifiedExistingEmail(input: {
  to: string;
  clinicName: string;
  portalUrl: string;
}): Promise<SendResult> {
  const transporter = getTransporter();
  if (!transporter) return { sent: false, reason: 'mailer_not_configured' };
  const subject = `Your Verified listing is live | Family Doctor Alerts`;
  const text = [
    `Good news, ${input.clinicName} is verified and your Verified listing is live.`,
    '',
    `Sign in to the clinic portal with your existing email and password: ${input.portalUrl}`,
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = [
    `<p>Good news, <strong>${input.clinicName}</strong> is verified and your Verified listing is live.</p>`,
    `<p><a href="${input.portalUrl}">Sign in to the clinic portal</a> with your existing email and password.</p>`,
    '<p>Family Doctor Alerts</p>',
  ].join('\n');
  try {
    await transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: input.to,
      subject,
      text,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] clinic verified existing failed', err);
    return { sent: false, reason: 'send_failed' };
  }
}

/** Claim rejected note: honest closure, refund handled via Stripe. */
export async function sendClaimRejectedEmail(input: {
  to: string;
  clinicName: string;
}): Promise<SendResult> {
  const transporter = getTransporter();
  if (!transporter) return { sent: false, reason: 'mailer_not_configured' };
  const subject = `About your clinic claim | Family Doctor Alerts`;
  const text = [
    `Thanks for claiming ${input.clinicName} on Family Doctor Alerts.`,
    '',
    'We could not verify this claim, so the Verified listing will not go live. If you started a subscription, it will be cancelled and any payment refunded.',
    '',
    'If you believe this is a mistake, reply to this email and we will take another look.',
    '',
    'Family Doctor Alerts',
  ].join('\n');
  const html = [
    `<p>Thanks for claiming <strong>${input.clinicName}</strong> on Family Doctor Alerts.</p>`,
    '<p>We could not verify this claim, so the Verified listing will not go live. If you started a subscription, it will be cancelled and any payment refunded.</p>',
    '<p>If you believe this is a mistake, reply to this email and we will take another look.</p>',
    '<p>Family Doctor Alerts</p>',
  ].join('\n');
  try {
    await transporter.sendMail({ from: process.env.MAIL_FROM, to: input.to, subject, text, html });
    return { sent: true };
  } catch (err) {
    console.error('[mailer] claim rejected failed', err);
    return { sent: false, reason: 'send_failed' };
  }
}
