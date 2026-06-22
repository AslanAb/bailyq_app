import { Modal, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useAppTheme } from '@/src/providers/theme-provider';

type ConfirmDialogProps = {
  cancelLabel?: string;
  confirmLabel?: string;
  destructive?: boolean;
  isConfirming?: boolean;
  message: string;
  onCancel: () => void;
  onConfirm: () => void;
  title: string;
  visible: boolean;
};

export function ConfirmDialog({
  cancelLabel = 'Отмена',
  confirmLabel = 'Подтвердить',
  destructive = false,
  isConfirming = false,
  message,
  onCancel,
  onConfirm,
  title,
  visible,
}: ConfirmDialogProps) {
  const { colors } = useAppTheme();

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: colors.modalOverlay }}
        edges={['top', 'right', 'bottom', 'left']}
      >
        <Pressable className="flex-1 items-center justify-center px-6" onPress={onCancel}>
          <Pressable className="w-full max-w-md" onPress={(event) => event.stopPropagation()}>
            <Box className="rounded-3xl border border-outline-200 bg-card px-6 py-6">
              <VStack space="lg">
                <VStack space="sm">
                  <Heading size="lg" className="text-typography-900">
                    {title}
                  </Heading>
                  <Text className="leading-6 text-typography-600">{message}</Text>
                </VStack>

                <VStack space="sm">
                  <Button
                    size="lg"
                    action={destructive ? 'negative' : 'primary'}
                    onPress={onConfirm}
                    isDisabled={isConfirming}
                  >
                    <ButtonText>{isConfirming ? 'Подождите...' : confirmLabel}</ButtonText>
                  </Button>

                  <Button
                    size="lg"
                    variant="outline"
                    action="secondary"
                    onPress={onCancel}
                    isDisabled={isConfirming}
                  >
                    <ButtonText>{cancelLabel}</ButtonText>
                  </Button>
                </VStack>
              </VStack>
            </Box>
          </Pressable>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}
