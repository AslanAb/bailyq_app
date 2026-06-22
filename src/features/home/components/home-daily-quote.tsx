import Feather from '@expo/vector-icons/Feather';
import { ActivityIndicator, Pressable } from 'react-native';

import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AuthDialogueHeader } from '@/src/components/auth/auth-dialogue-header';
import { useRefreshDailyQuoteMutation } from '@/src/features/daily-quote/daily-quote.mutations';
import { useDailyQuoteQuery } from '@/src/features/daily-quote/daily-quote.queries';
import { showErrorToast } from '@/src/lib/toast';
import { normalizeQuoteCurrencyToTenge } from '@/src/lib/quote-currency';
import { ZhanekoColors } from '@/src/theme/colors';

const zhanekoHappy = require('@/assets/images/zhaneko/happy.png');

function DailyQuoteSkeleton() {
  return (
    <Box className="mb-2 overflow-hidden" style={{ minHeight: 200 }}>
      <Box className="flex-row items-end px-1">
        <Box className="mb-14 mr-2 h-20 flex-1 rounded-2xl bg-background-100" />
        <Box className="h-[220px] w-[168px] rounded-2xl bg-background-100" />
      </Box>
    </Box>
  );
}

export function HomeDailyQuoteSkeleton() {
  return <DailyQuoteSkeleton />;
}

function DailyQuoteRefreshButton({
  disabled,
  isRefreshing,
  onPress,
}: {
  disabled: boolean;
  isRefreshing: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityLabel="Обновить мысль дня"
      disabled={disabled}
      onPress={onPress}
      className="h-9 w-9 items-center justify-center rounded-full bg-background-100"
    >
      {isRefreshing ? (
        <ActivityIndicator size="small" color={ZhanekoColors.icon} />
      ) : (
        <Feather name="refresh-cw" size={16} color={ZhanekoColors.icon} />
      )}
    </Pressable>
  );
}

export function HomeDailyQuoteSection() {
  const { data, isLoading, isError, refetch, isFetching } = useDailyQuoteQuery();
  const refreshMutation = useRefreshDailyQuoteMutation();

  const isRefreshing = refreshMutation.isPending || (isFetching && !isLoading);

  const handleRefresh = () => {
    refreshMutation.mutate(undefined, {
      onError: (error) => {
        showErrorToast({
          text1: 'Не удалось обновить',
          text2: error instanceof Error ? error.message : 'Попробуйте позже.',
        });
      },
    });
  };

  if (isLoading) {
    return <DailyQuoteSkeleton />;
  }

  if (refreshMutation.isPending) {
    return (
      <AuthDialogueHeader
        question="Подожди немного, я делаю анализ..."
        characterImage={zhanekoHappy}
        animated={false}
        fitContent
        topAction={
          <DailyQuoteRefreshButton disabled isRefreshing onPress={handleRefresh} />
        }
      />
    );
  }

  if (isError && !data) {
    return (
      <Box className="rounded-2xl border border-dashed border-outline-300 bg-card px-5 py-4">
        <VStack space="xs">
          <Text className="text-sm text-typography-500">Не удалось загрузить мысль дня.</Text>
          <Pressable
            onPress={() => {
              void refetch();
            }}
            className="self-start rounded-full bg-background-100 px-3 py-2"
          >
            <Text className="text-sm font-medium text-typography-900">Повторить</Text>
          </Pressable>
        </VStack>
      </Box>
    );
  }

  if (!data?.quote_text) {
    return null;
  }

  return (
    <AuthDialogueHeader
      question={normalizeQuoteCurrencyToTenge(data.quote_text)}
      characterImage={zhanekoHappy}
      animated={false}
      fitContent
      topAction={
        <DailyQuoteRefreshButton
          disabled={isRefreshing}
          isRefreshing={isRefreshing}
          onPress={handleRefresh}
        />
      }
    />
  );
}
