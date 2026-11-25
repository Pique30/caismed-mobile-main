// Configuração do app. Troque o endereço da API quando o back-end estiver publicado.
// Pode ser definido por variável de ambiente: EXPO_PUBLIC_API_URL e EXPO_PUBLIC_USE_MOCK.
export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';

// true  = o app usa dados de demonstração guardados no aparelho (não precisa de back-end)
// false = o app conversa com a API REST em API_URL
export const USE_MOCK = (process.env.EXPO_PUBLIC_USE_MOCK ?? 'true') !== 'false';

export const API_TIMEOUT_MS = 12000;
