const nodemailer = require('nodemailer');

const mailPort = Number(process.env.MAIL_PORT) || 587;

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: mailPort,
  secure: mailPort === 465,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASSWORD,
  },
});

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Memformat tanggal lamaran agar mudah dibaca (zona waktu Asia/Jakarta).
 */
const formatAppliedAt = (value) => {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value ?? '-');
  }

  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'full',
    timeStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(date);
};

/**
 * Mengirim notifikasi email lamaran baru HANYA ke email pemilik lowongan.
 */
const sendApplicationNotification = async ({
  to,
  ownerName,
  jobTitle,
  applicantName,
  applicantEmail,
  appliedAt,
}) => {
  const formattedAppliedAt = formatAppliedAt(appliedAt);
  const greetingName = ownerName ? `Halo ${ownerName},` : 'Halo,';
  const jobLabel = jobTitle || 'lowongan Anda';

  const subject = `Lamaran Baru untuk Posisi ${jobLabel}`;

  const text = [
    greetingName,
    '',
    `Ada lamaran baru untuk posisi ${jobLabel} di OpenJob.`,
    '',
    `Nama pelamar   : ${applicantName}`,
    `Email pelamar  : ${applicantEmail}`,
    `Tanggal lamaran: ${formattedAppliedAt}`,
    '',
    'Silakan buka dashboard OpenJob untuk meninjau lamaran tersebut.',
  ].join('\n');

  const html = `
    <div>
      <p>${escapeHtml(greetingName)}</p>
      <p>Ada lamaran baru untuk posisi <strong>${escapeHtml(jobLabel)}</strong> di OpenJob.</p>
      <ul>
        <li><strong>Nama pelamar:</strong> ${escapeHtml(applicantName)}</li>
        <li><strong>Email pelamar:</strong> ${escapeHtml(applicantEmail)}</li>
        <li><strong>Tanggal lamaran:</strong> ${escapeHtml(formattedAppliedAt)}</li>
      </ul>
      <p>Silakan buka dashboard OpenJob untuk meninjau lamaran tersebut.</p>
    </div>
  `.trim();

  return transporter.sendMail({
    from: process.env.MAIL_USER || 'no-reply@openjob.local',
    to,
    subject,
    text,
    html,
  });
};

module.exports = {
  sendApplicationNotification,
  formatAppliedAt,
};
