import * as yup from 'yup';

export function sanitizePasswordInput(value: string) {
  return value.replace(/[^\x21-\x7E]/g, '');
}

export const emailSchema = yup
  .string()
  .trim()
  .email('Введите корректный email.')
  .required('Введите email.');

export const passwordSchema = yup
  .string()
  .trim()
  .required('Введите пароль.')
  .min(6, 'Пароль должен быть не короче 6 символов.')
  .max(16, 'Пароль должен быть не длиннее 16 символов.')
  .matches(/[0-9]/, 'Пароль должен содержать цифры.')
// .matches(/[a-zA-Z]/, 'Пароль должен содержать латинские буквы.')
