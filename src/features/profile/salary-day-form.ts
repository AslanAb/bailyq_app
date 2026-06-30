import * as yup from 'yup';

export const salaryDaySchema = yup
  .object({
    salaryDayOfMonth: yup
      .string()
      .trim()
      .required('Введите день зарплаты.')
      .test('salary-day-range', 'Введите число от 1 до 31.', (value) => {
        const parsed = Number.parseInt(value ?? '', 10);
        return Number.isInteger(parsed) && parsed >= 1 && parsed <= 31;
      }),
  })
  .required();

export type SalaryDayFormValues = yup.InferType<typeof salaryDaySchema>;

export function sanitizeSalaryDayInput(value: string) {
  return value.replace(/\D/g, '').slice(0, 2);
}
