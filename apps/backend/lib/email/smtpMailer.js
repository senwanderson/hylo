import nodemailer from 'nodemailer'

const TEMPLATE_COPY = {
  tem_h99yGHv9MXTpMrPSDVTjQFyB: {
    subject: 'Confirm your email',
    heading: 'Confirm your email',
    body: data => `Your verification code is ${data.code || ''}.`,
    cta: data => data.verify_url,
    ctaLabel: 'Confirm email'
  },
  tem_phRPHm3y6RHvRFww6Vc3VBVB: {
    subject: 'Reset your password',
    heading: 'Reset your password',
    body: () => 'Use the link below to choose a new password.',
    cta: data => data.login_url,
    ctaLabel: 'Reset password'
  },
  tem_fqGSrDrSK6WpjTBFXSfY79k4: {
    subject: 'Finish creating your account',
    heading: 'Finish creating your account',
    body: () => 'Your email is confirmed. Continue to finish registration.',
    cta: data => data.verify_url || data.login_url,
    ctaLabel: 'Continue'
  },
  tem_GTwXKBfkTpTHRfHpmJWbYr9d: {
    subject: data => data.subject || `Invitation to ${data.group_name || 'a group'}`,
    heading: data => `You are invited to ${data.group_name || 'a group'}`,
    body: data => data.message || `${data.inviter_name || 'Someone'} invited you to join ${data.group_name || 'a group'}.`,
    cta: data => data.invite_link || data.group_url,
    ctaLabel: 'Accept invitation'
  },
  tem_jkdjbcSVK9cmGvwXbtX9PQbJ: {
    subject: 'Welcome',
    heading: 'Welcome',
    body: () => 'Your account is ready.',
    cta: data => data.login_url || data.group_url,
    ctaLabel: 'Open'
  },
  tem_jFYJ3bxMyfbbtbwgDGS4JGfK: {
    subject: data => data.subject || 'Notification',
    heading: data => data.subject || 'Notification',
    body: data => data.body || data.message || '',
    cta: data => data.url,
    ctaLabel: 'Open'
  }
}

let transporter

function getTransporter () {
  if (transporter) return transporter
  const port = Number(process.env.SMTP_PORT || 587)
  const secure = process.env.SMTP_SECURE === 'true' || process.env.SMTP_SECURE === '1' || port === 465
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || '' }
      : undefined
  })
  return transporter
}

function escapeHtml (value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function resolve (value, data) {
  return typeof value === 'function' ? value(data) : value
}

function fallbackBody (data) {
  if (!data || typeof data !== 'object') return ''
  if (data.body) return String(data.body)
  if (data.message) return String(data.message)
  if (data.post && (data.post.name || data.post.title)) {
    return data.post.name || data.post.title
  }
  return Object.keys(data)
    .filter(key => typeof data[key] === 'string' && !key.includes('url') && key !== 'tracking_pixel_url')
    .slice(0, 8)
    .map(key => `${key}: ${data[key]}`)
    .join('\n')
}

function fallbackCta (data) {
  if (!data || typeof data !== 'object') return ''
  return data.verify_url || data.login_url || data.invite_link || data.task_url ||
    (data.post && (data.post.url || data.post.link)) || data.group_url || data.email_settings_url || ''
}

/** Builds a simple HTML + text message from SendWithUs-style template data. */
export function renderSmtpTemplate (opts) {
  const data = opts.email_data || {}
  const spec = TEMPLATE_COPY[opts.email_id] || {}
  const subject = resolve(spec.subject, data) || data.subject || 'Notification'
  const heading = resolve(spec.heading, data) || subject
  const body = resolve(spec.body, data) || fallbackBody(data)
  const cta = resolve(spec.cta, data) || fallbackCta(data)
  const ctaLabel = spec.ctaLabel || 'Open'
  const text = [heading, '', body, cta ? `\n${cta}` : ''].filter(Boolean).join('\n')
  const html = `<!doctype html><html><body style="font-family:sans-serif;line-height:1.4;color:#222">
    <h1 style="font-size:20px">${escapeHtml(heading)}</h1>
    <p>${escapeHtml(body).replace(/\n/g, '<br>')}</p>
    ${cta ? `<p><a href="${escapeHtml(cta)}">${escapeHtml(ctaLabel)}</a></p><p>${escapeHtml(cta)}</p>` : ''}
  </body></html>`
  return { subject, text, html }
}

/** Sends one message through SMTP using the same opts shape as SendWithUs. */
export function sendSmtpEmail (opts) {
  const rendered = renderSmtpTemplate(opts)
  const fromAddress = (opts.sender && opts.sender.address) || process.env.EMAIL_SENDER
  const fromName = (opts.sender && opts.sender.name) || 'Hylo'
  const mail = {
    from: fromName ? `"${fromName}" <${fromAddress}>` : fromAddress,
    to: opts.recipient && opts.recipient.address,
    subject: rendered.subject,
    text: rendered.text,
    html: rendered.html
  }
  if (opts.sender && opts.sender.reply_to) mail.replyTo = opts.sender.reply_to
  if (opts.headers) mail.headers = opts.headers
  return getTransporter().sendMail(mail)
}

export function smtpConfigured () {
  return Boolean(process.env.SMTP_HOST)
}
