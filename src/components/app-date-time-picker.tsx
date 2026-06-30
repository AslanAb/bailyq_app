import Feather from '@expo/vector-icons/Feather';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useCallback, useState } from 'react';
import { Platform, Pressable } from 'react-native';
import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { WebDateInput } from '@/src/components/web-date-input';
import { ZhanekoColors } from '@/src/theme/colors';

type DatePickerFieldProps = {
  value: Date;
  onChange: (date: Date) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  label?: string;
  formatValue: (date: Date) => string;
  /** Pass from parent when field is inside BottomSheetModal — render AndroidDatePickerDialog outside the sheet. */
  androidPickerVisible?: boolean;
  onAndroidPickerVisibleChange?: (visible: boolean) => void;
};

function applyDatePickerChange(
  event: DateTimePickerEvent,
  date: Date | undefined,
  onChange: (date: Date) => void,
  onClose?: () => void
) {
  if (Platform.OS === 'android') {
    onClose?.();
  }

  if (event.type === 'dismissed' || !date) {
    return;
  }

  onChange(date);
}

export function AndroidDatePickerDialog({
  visible,
  value,
  onChange,
  maximumDate,
  minimumDate,
  onDismiss,
}: {
  visible: boolean;
  value: Date;
  onChange: (date: Date) => void;
  maximumDate?: Date;
  minimumDate?: Date;
  onDismiss: () => void;
}) {
  if (Platform.OS !== 'android' || !visible) {
    return null;
  }

  return (
    <DateTimePicker
      value={value}
      mode="date"
      display="default"
      maximumDate={maximumDate}
      minimumDate={minimumDate}
      onChange={(event, date) => {
        applyDatePickerChange(event, date, onChange, onDismiss);
      }}
    />
  );
}

/** Standard Expo date picker: spinner on iOS, system dialog on Android, native input on web. */
export function DatePickerField({
  value,
  onChange,
  maximumDate,
  minimumDate,
  label,
  formatValue,
  androidPickerVisible,
  onAndroidPickerVisibleChange,
}: DatePickerFieldProps) {
  const [uncontrolledVisible, setUncontrolledVisible] = useState(false);
  const isControlled = androidPickerVisible !== undefined;
  const androidVisible = isControlled ? androidPickerVisible : uncontrolledVisible;

  const setAndroidVisible = useCallback(
    (visible: boolean) => {
      if (isControlled) {
        onAndroidPickerVisibleChange?.(visible);
        return;
      }

      setUncontrolledVisible(visible);
    },
    [isControlled, onAndroidPickerVisibleChange]
  );

  const onDateChange = useCallback(
    (event: DateTimePickerEvent, date?: Date) => {
      applyDatePickerChange(event, date, onChange, () => setAndroidVisible(false));
    },
    [onChange, setAndroidVisible]
  );

  if (Platform.OS === 'web') {
    return <WebDateInput value={value} maximumDate={maximumDate} onChange={onChange} />;
  }

  if (Platform.OS === 'ios') {
    return (
      <Box className="rounded-2xl border border-outline-200 bg-background-50 px-2 py-2">
        <DateTimePicker
          value={value}
          mode="date"
          display="spinner"
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onChange={onDateChange}
          locale="ru-RU"
        />
      </Box>
    );
  }

  return (
    <>
      <Pressable
        onPress={() => setAndroidVisible(true)}
        className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
      >
        <Box className="flex-row items-center justify-between">
          {label ? (
            <VStack space="xs">
              <Text className="text-sm text-typography-500">{label}</Text>
              <Text className="text-base text-typography-900">{formatValue(value)}</Text>
            </VStack>
          ) : (
            <Text className="text-base text-typography-900">{formatValue(value)}</Text>
          )}
          <Feather name="calendar" size={18} color={ZhanekoColors.icon} />
        </Box>
      </Pressable>

      {!isControlled ? (
        <AndroidDatePickerDialog
          visible={androidVisible}
          value={value}
          onChange={onChange}
          maximumDate={maximumDate}
          minimumDate={minimumDate}
          onDismiss={() => setAndroidVisible(false)}
        />
      ) : null}
    </>
  );
}