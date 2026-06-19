import DateTimePicker, {
  DateTimePickerAndroid,
  type AndroidNativeProps,
  type IOSNativeProps,
} from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

import { ZhanekoColors } from '@/src/theme/colors';
import { useAppTheme } from '@/src/providers/theme-provider';

type AppDateTimePickerProps = IOSNativeProps & AndroidNativeProps;

type OpenAppDatePickerOptions = Pick<
  AndroidNativeProps,
  'value' | 'onChange' | 'maximumDate' | 'minimumDate' | 'mode'
>;

export function openAppDatePicker(options: OpenAppDatePickerOptions) {
  if (Platform.OS !== 'android') {
    return;
  }

  DateTimePickerAndroid.open({
    design: 'material',
    display: 'default',
    positiveButton: { label: 'OK', textColor: ZhanekoColors.text },
    negativeButton: { label: 'Отмена', textColor: ZhanekoColors.textMutedLight },
    ...options,
  });
}

export function AppDateTimePicker(props: AppDateTimePickerProps) {
  const { colorScheme } = useAppTheme();

  if (Platform.OS === 'android') {
    return (
      <DateTimePicker
        design="material"
        positiveButton={{ label: 'OK', textColor: ZhanekoColors.text }}
        negativeButton={{ label: 'Отмена', textColor: ZhanekoColors.textMutedLight }}
        {...props}
      />
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        themeVariant={colorScheme}
        textColor={ZhanekoColors.text}
        accentColor={ZhanekoColors.icon}
        {...props}
      />
    );
  }

  return <DateTimePicker {...props} />;
}
