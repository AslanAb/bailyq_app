import Ionicons from '@expo/vector-icons/Ionicons';

import { PressableScale } from '@/src/components/pressable-scale';
import { ZhanekoColors } from '@/src/theme/colors';

type AuthBackButtonProps = {
  onPress: () => void;
};

export function AuthBackButton({ onPress }: AuthBackButtonProps) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel="Назад"
      hitSlop={8}
      onPress={onPress}
      className="h-10 w-10 items-center justify-center rounded-full"
    >
      <Ionicons name="chevron-back" size={24} color={ZhanekoColors.text} />
    </PressableScale>
  );
}
