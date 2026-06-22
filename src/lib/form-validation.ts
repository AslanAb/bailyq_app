import * as yup from 'yup';

export function sanitizePasswordInput(value: string) {
  return value.replace(/[^\x21-\x7E]/g, '');
}

export const emailSchema = yup
  .string()
  .trim()
  .email('Введите корректный email.')
  .required('Введите email.');

export const PASSWORD_REQUIREMENTS_HINT =
  'Минимум 8 символов: латиница, цифра, заглавная и строчная буква.';

export const passwordSchema = yup
  .string()
  .trim()
  .required('Введите пароль.')
  .min(8, 'Пароль должен быть не короче 8 символов.')
  .max(64, 'Пароль должен быть не длиннее 64 символов.')
  .matches(/^[\x21-\x7E]+$/, 'Пароль должен содержать только латинские символы.')
  .matches(/[0-9]/, 'Пароль должен содержать цифру.')
  .matches(/[A-Z]/, 'Пароль должен содержать заглавную латинскую букву.')
  .matches(/[a-z]/, 'Пароль должен содержать строчную латинскую букву.');

export const EMAIL_OTP_LENGTH = 8;

export const emailOtpCodeSchema = yup
  .string()
  .trim()
  .required('Введите код из письма.')
  .matches(/^\d{8}$/, `Введите ${EMAIL_OTP_LENGTH}-значный код из письма.`);
