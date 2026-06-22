import DateTimePicker, {
  type AndroidNativeProps,
  type IOSNativeProps,
} from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

import { useAppTheme } from '@/src/providers/theme-provider';
import { ZhanekoColors } from '@/src/theme/colors';

type AppDateTimePickerProps = IOSNativeProps & AndroidNativeProps;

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
