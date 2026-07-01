const NETWORK_ERROR_MESSAGE =
  'Нет соединения с сервером. Проверьте интернет и попробуйте снова.';

function isNetworkFetchError(error: unknown) {
  if (!(error instanceof Error)) {
    return false;
  }

  return /status provided \(0\)|network request failed|failed to fetch|load failed|networkerror/i.test(
    error.message
  );
}

export function toNetworkFetchError(error: unknown) {
  if (isNetworkFetchError(error)) {
    return new Error(NETWORK_ERROR_MESSAGE);
  }

  return error instanceof Error ? error : new Error('Не удалось выполнить запрос.');
}

export function createSafeFetch(baseFetch: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    try {
      const response = await baseFetch(input, init);

      if (response.status === 0) {
        throw new Error(NETWORK_ERROR_MESSAGE);
      }

      return response;
    } catch (error) {
      throw toNetworkFetchError(error);
    }
  };
}

export const safeFetch = createSafeFetch();
