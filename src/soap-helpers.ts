// Helpers para criar requisições SOAP

export function createSoapEnvelope(action: string, body: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <${action} xmlns="http://tempuri.org/">
      ${body}
    </${action}>
  </soap:Body>
</soap:Envelope>`;
}

export function createGetUsersRequest(page?: number, pageSize?: number): string {
  let body = '<request>';
  if (page !== undefined) {
    body += `<Page>${page}</Page>`;
  }
  if (pageSize !== undefined) {
    body += `<PageSize>${pageSize}</PageSize>`;
  }
  body += '</request>';

  return createSoapEnvelope('GetUsers', body);
}

export function createGetMusicsRequest(
  playlistId?: number,
  artist?: string,
  searchTerm?: string,
  page?: number,
  pageSize?: number
): string {
  let body = '<request>';
  if (playlistId !== undefined) {
    body += `<PlaylistId>${playlistId}</PlaylistId>`;
  }
  if (artist) {
    body += `<Artist>${artist}</Artist>`;
  }
  if (searchTerm) {
    body += `<SearchTerm>${searchTerm}</SearchTerm>`;
  }
  if (page !== undefined) {
    body += `<Page>${page}</Page>`;
  }
  if (pageSize !== undefined) {
    body += `<PageSize>${pageSize}</PageSize>`;
  }
  body += '</request>';

  return createSoapEnvelope('GetMusics', body);
}

export function createGetPlaylistsRequest(
  userId?: number,
  systemOnly?: boolean,
  page?: number,
  pageSize?: number
): string {
  let body = '<request>';
  if (userId !== undefined) {
    body += `<UserId>${userId}</UserId>`;
  }
  if (systemOnly !== undefined) {
    body += `<SystemOnly>${systemOnly}</SystemOnly>`;
  }
  if (page !== undefined) {
    body += `<Page>${page}</Page>`;
  }
  if (pageSize !== undefined) {
    body += `<PageSize>${pageSize}</PageSize>`;
  }
  body += '</request>';

  return createSoapEnvelope('GetPlaylists', body);
}

export function parseSoapResponse(xmlResponse: string, elementName: string): any {
  try {
    // Extrai o conteúdo do elemento específico
    const regex = new RegExp(`<${elementName}[^>]*>([\\s\\S]*?)</${elementName}>`, 'i');
    const match = xmlResponse.match(regex);

    if (!match) {
      return null;
    }

    // Parse básico do XML (simplificado para K6)
    // Em produção, considere usar uma biblioteca XML mais robusta
    const content = match[1];

    // Função auxiliar para extrair valores
    const extractValue = (tag: string): string | null => {
      const valueRegex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
      const valueMatch = content.match(valueRegex);
      return valueMatch ? valueMatch[1].trim() : null;
    };

    // Função para extrair arrays
    const extractArray = (containerTag: string, itemTag: string): any[] => {
      const containerRegex = new RegExp(`<${containerTag}[^>]*>([\\s\\S]*?)</${containerTag}>`, 'i');
      const containerMatch = content.match(containerRegex);

      if (!containerMatch) {
        return [];
      }

      const itemsRegex = new RegExp(`<${itemTag}[^>]*>([\\s\\S]*?)</${itemTag}>`, 'gi');
      const items = containerMatch[1].match(itemsRegex) || [];

      return items.map((item: string) => {
        // Parse simples de cada item
        return { raw: item };
      });
    };

    return {
      raw: content,
      extractValue,
      extractArray
    };
  } catch (e) {
    console.error('Erro ao parsear resposta SOAP:', e);
    return null;
  }
}

export function getSoapHeaders(action: string) {
  return {
    'Content-Type': 'text/xml; charset=utf-8',
    'SOAPAction': `http://tempuri.org/${action}`
  };
}

// Headers padrão (para compatibilidade)
export const SOAP_HEADERS = {
  'Content-Type': 'text/xml; charset=utf-8',
  'SOAPAction': ''
};
