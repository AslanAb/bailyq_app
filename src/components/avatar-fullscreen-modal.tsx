import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { Modal, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { ZhanekoColors } from '@/src/theme/colors';

type AvatarFullscreenModalProps = {
  avatarLetter: string;
  avatarUrl: string | null;
  isVisible: boolean;
  onClose: () => void;
};

export function AvatarFullscreenModal({
  avatarLetter,
  avatarUrl,
  isVisible,
  onClose,
}: AvatarFullscreenModalProps) {
  return (
    <Modal transparent animationType="fade" visible={isVisible} onRequestClose={onClose}>
      <SafeAreaView className="flex-1 bg-black/90" edges={['top', 'right', 'bottom', 'left']}>
        <Pressable className="flex-1" onPress={onClose}>
          <Box className="flex-1 items-center justify-center px-8">
            <Pressable onPress={() => undefined}>
              {avatarUrl ? (
                <Image
                  source={avatarUrl}
                  contentFit="contain"
                  style={{ width: 280, height: 280, borderRadius: 140 }}
                />
              ) : (
                <Box className="h-72 w-72 items-center justify-center rounded-full border border-outline-200 bg-background-50">
                  <Text className="text-7xl font-bold text-typography-900">{avatarLetter}</Text>
                </Box>
              )}
            </Pressable>
          </Box>
        </Pressable>

        <Pressable
          onPress={onClose}
          accessibilityLabel="Закрыть"
          className="absolute right-6 top-8 h-10 w-10 items-center justify-center rounded-full bg-white/20"
        >
          <Feather name="x" size={22} color={ZhanekoColors.icon} />
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
