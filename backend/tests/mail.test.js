import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';

// nodemailer is mocked: these tests never open a connection or send real email.
const sendMail = vi.fn();
const createTransport = vi.fn(() => ({ sendMail }));
vi.mock('nodemailer', () => ({ default: { createTransport } }));

// Loaded fresh each time, because the transporter is cached inside the module.
const loadMail = async () => {
  vi.resetModules();
  return import('../src/services/mail.service.js');
};

const ENV_NAMES = [
  'NODE_ENV',
  'DEV_LOG_OTP',
  'MAIL_FROM',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_SECURE',
];
let saved;
let logSpy;

beforeEach(() => {
  saved = Object.fromEntries(ENV_NAMES.map((n) => [n, process.env[n]]));
  for (const n of ENV_NAMES) delete process.env[n];
  sendMail.mockReset().mockResolvedValue({ response: '250 OK' });
  createTransport.mockClear();
  logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  for (const n of ENV_NAMES) {
    if (saved[n] === undefined) delete process.env[n];
    else process.env[n] = saved[n];
  }
  logSpy.mockRestore();
});

const devLines = () => logSpy.mock.calls.filter(([line]) => String(line).startsWith('[dev] OTP'));

describe('dev OTP log', () => {
  test('logs in development when DEV_LOG_OTP=true', async () => {
    process.env.NODE_ENV = 'development';
    process.env.DEV_LOG_OTP = 'true';
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(devLines()).toEqual([['[dev] OTP for ali@uog.edu.pk: 123456']]);
  });

  test('does not log without DEV_LOG_OTP, even in development', async () => {
    process.env.NODE_ENV = 'development';
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(devLines()).toHaveLength(0);
  });

  test('does not log when DEV_LOG_OTP is anything but "true"', async () => {
    process.env.NODE_ENV = 'development';
    process.env.DEV_LOG_OTP = '1';
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(devLines()).toHaveLength(0);
  });

  test('does not log when NODE_ENV is unset or not "development", even with DEV_LOG_OTP=true', async () => {
    process.env.DEV_LOG_OTP = 'true'; // NODE_ENV is unset here (the setup clears it)
    let mail = await loadMail();
    await mail.sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(devLines()).toHaveLength(0);

    process.env.NODE_ENV = 'staging';
    mail = await loadMail();
    await mail.sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(devLines()).toHaveLength(0);
  });

  test('never logs in production, even with DEV_LOG_OTP=true', async () => {
    process.env.NODE_ENV = 'production';
    process.env.DEV_LOG_OTP = 'true';
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(devLines()).toHaveLength(0);
    expect(logSpy.mock.calls.flat().join(' ')).not.toContain('123456');
  });

  test('logs before sending, so the code is visible when SMTP fails', async () => {
    process.env.NODE_ENV = 'development';
    process.env.DEV_LOG_OTP = 'true';
    sendMail.mockRejectedValue(new Error('smtp down'));
    const { sendOtpEmail } = await loadMail();
    await expect(sendOtpEmail('ali@uog.edu.pk', '654321')).rejects.toThrow('smtp down');
    expect(devLines()).toHaveLength(1);
  });
});

describe('reset code email (UC-24)', () => {
  test('the code and the 10-minute validity are in the text, sent to the student', async () => {
    const { sendResetCodeEmail } = await loadMail();
    await sendResetCodeEmail('ali@uog.edu.pk', '123456');
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe('ali@uog.edu.pk');
    expect(mail.subject).toContain('reset');
    expect(mail.text).toContain('123456');
    expect(mail.text).toContain('10 minutes');
  });

  test('logs in the dev terminal only with NODE_ENV=development and DEV_LOG_OTP=true', async () => {
    process.env.NODE_ENV = 'development';
    process.env.DEV_LOG_OTP = 'true';
    let mail = await loadMail();
    await mail.sendResetCodeEmail('ali@uog.edu.pk', '123456');
    expect(logSpy).toHaveBeenCalledWith('[dev] reset code for ali@uog.edu.pk: 123456');

    logSpy.mockClear();
    process.env.NODE_ENV = 'production';
    mail = await loadMail();
    await mail.sendResetCodeEmail('ali@uog.edu.pk', '123456');
    expect(logSpy.mock.calls.flat().join(' ')).not.toContain('123456');
  });
});

describe('transport settings', () => {
  test('defaults to Gmail on 465 with TLS, and keeps the timeouts', async () => {
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      }),
    );
  });

  test('reads host, port, secure and login from .env (Brevo)', async () => {
    process.env.SMTP_HOST = 'smtp-relay.brevo.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'login@smtp-brevo.com';
    process.env.SMTP_PASS = 'key';
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp-relay.brevo.com',
        port: 587,
        secure: false,
        auth: { user: 'login@smtp-brevo.com', pass: 'key' },
      }),
    );
  });

  test('empty values in .env fall back to the Gmail defaults', async () => {
    process.env.SMTP_HOST = '';
    process.env.SMTP_PORT = '';
    process.env.SMTP_SECURE = '';
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'smtp.gmail.com', port: 465, secure: true }),
    );
  });

  test('the from address is MAIL_FROM, or SMTP_USER when it is not set', async () => {
    process.env.SMTP_USER = 'login@smtp-brevo.com';
    process.env.MAIL_FROM = 'UniSpace <noreply@example.com>';
    let mail = await loadMail();
    await mail.sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(sendMail).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: 'UniSpace <noreply@example.com>', to: 'ali@uog.edu.pk' }),
    );

    delete process.env.MAIL_FROM;
    mail = await loadMail();
    await mail.sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(sendMail).toHaveBeenLastCalledWith(
      expect.objectContaining({ from: 'login@smtp-brevo.com' }),
    );
  });

  test('the code is in the message text', async () => {
    const { sendOtpEmail } = await loadMail();
    await sendOtpEmail('ali@uog.edu.pk', '123456');
    expect(sendMail.mock.calls[0][0].text).toContain('123456');
  });
});
