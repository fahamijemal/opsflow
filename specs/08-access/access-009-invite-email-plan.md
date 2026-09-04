# Plan: Invite email delivery

1. Add nodemailer mailer module; read SMTP_* / WEB_ORIGIN env.
2. Call send after invite + resend; set `emailSent` on response.
3. Surface email status on Users page; document env in `.env.example`.
4. Unit-test mail skip / success / failure paths.
