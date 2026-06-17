import { Platform } from 'react-native';

import { Box } from '@/components/ui/box';
import { ZhanekoColors } from '@/src/theme/colors';

type WebDateInputProps = {
  maximumDate?: Date;
  onChange: (date: Date) => void;
  value: Date;
};

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export function WebDateInput({ value, onChange, maximumDate = new Date() }: WebDateInputProps) {
  if (Platform.OS !== 'web') {
    return null;
  }

  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-3">
      <input
        type="date"
        value={toIsoDate(value)}
        max={toIsoDate(maximumDate)}
        onChange={(event) => {
          if (!event.target.value) {
            return;
          }

          onChange(new Date(`${event.target.value}T00:00:00`));
        }}
        style={{
          width: '100%',
          border: 'none',
          background: 'transparent',
          fontSize: 16,
          color: ZhanekoColors.text,
          colorScheme: 'dark',
        }}
      />
    </Box>
  );
}
