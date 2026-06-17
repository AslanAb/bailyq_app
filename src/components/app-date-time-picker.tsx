import DateTimePicker, {
  type AndroidNativeProps,
  type IOSNativeProps,
} from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';

import { ZhanekoColors } from '@/src/theme/colors';

type AppDateTimePickerProps = IOSNativeProps & AndroidNativeProps;

export function AppDateTimePicker(props: AppDateTimePickerProps) {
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
        themeVariant="dark"
        textColor={ZhanekoColors.text}
        accentColor={ZhanekoColors.text}
        {...props}
      />
    );
  }

  return <DateTimePicker {...props} />;
}
