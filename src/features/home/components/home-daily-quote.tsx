import Feather from '@expo/vector-icons/Feather';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { ActivityIndicator, Pressable } from 'react-native';

import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useRefreshDailyQuoteMutation } from '@/src/features/daily-quote/daily-quote.mutations';
import { useDailyQuoteQuery } from '@/src/features/daily-quote/daily-quote.queries';
import { showErrorToast } from '@/src/lib/toast';

function DailyQuoteSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="md">
        <Box className="flex-row items-center justify-between">
          <Box className="h-5 w-36 rounded-full bg-background-100" />
          <Box className="h-9 w-9 rounded-full bg-background-100" />
        </Box>
        <Box className="h-4 w-full rounded-full bg-background-100" />
        <Box className="h-4 w-[80%] rounded-full bg-background-100" />
      </VStack>
    </Box>
  );
}

export function HomeDailyQuoteSkeleton() {
  return <DailyQuoteSkeleton />;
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

  if (isError && !data) {
    return (
      <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-4">
        <VStack space="xs">
          <Text className="text-sm text-typography-500">Не удалось загрузить мысль дня.</Text>
          <Pressable
            onPress={() => {
              void refetch();
            }}
            className="self-start rounded-full bg-background-100 px-3 py-2"
          >
            <Text className="text-sm font-medium text-primary-600">Повторить</Text>
          </Pressable>
        </VStack>
      </Box>
    );
  }

  if (!data?.quote_text) {
    return null;
  }

  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="md">
        <Box className="flex-row items-start justify-between gap-3">
          <Box className="flex-row items-center gap-2">
            <Box className="h-8 w-8 items-center justify-center rounded-full bg-primary-50">
              <FontAwesome6 name="wand-magic-sparkles" size={14} color="#2563eb" />
            </Box>
            <Text className="text-sm font-medium text-typography-500">Мысль дня от AI</Text>
          </Box>

          <Pressable
            accessibilityLabel="Обновить мысль дня"
            disabled={isRefreshing}
            onPress={handleRefresh}
            className="h-9 w-9 items-center justify-center rounded-full bg-background-100"
          >
            {isRefreshing ? (
              <ActivityIndicator size="small" color="#2563eb" />
            ) : (
              <Feather name="refresh-cw" size={16} color="#2563eb" />
            )}
          </Pressable>
        </Box>

        <Text className="text-base leading-6 text-typography-900">{data.quote_text}</Text>
      </VStack>
    </Box>
  );
}
