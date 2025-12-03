// Helpers para criar requisições SOAP Java (Spring WS)

const SOAP_NAMESPACE_USERS = 'http://musicfy.viniciusdev26.github.com/soap/users';
const SOAP_NAMESPACE_MUSICS = 'http://musicfy.viniciusdev26.github.com/soap/musics';
const SOAP_NAMESPACE_PLAYLISTS = 'http://musicfy.viniciusdev26.github.com/soap/playlists';

export function createSoapEnvelope(action: string, body: string, namespace: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:mus="${namespace}">
  <soap:Body>
    <mus:${action}>${body}</mus:${action}>
  </soap:Body>
</soap:Envelope>`;
}

export function createGetUsersRequest(page?: number, pageSize?: number): string {
  let body = '';
  if (page !== undefined) {
    body += `<mus:page>${page}</mus:page>`;
  }
  if (pageSize !== undefined) {
    body += `<mus:pageSize>${pageSize}</mus:pageSize>`;
  }

  return createSoapEnvelope('GetUsersRequest', body, SOAP_NAMESPACE_USERS);
}

export function createGetMusicsRequest(
  playlistId?: number,
  artist?: string,
  searchTerm?: string,
  page?: number,
  pageSize?: number
): string {
  let body = '';
  if (playlistId !== undefined) {
    body += `<mus:playlistId>${playlistId}</mus:playlistId>`;
  }
  if (artist) {
    body += `<mus:artist>${artist}</mus:artist>`;
  }
  if (searchTerm) {
    body += `<mus:searchTerm>${searchTerm}</mus:searchTerm>`;
  }
  if (page !== undefined) {
    body += `<mus:page>${page}</mus:page>`;
  }
  if (pageSize !== undefined) {
    body += `<mus:pageSize>${pageSize}</mus:pageSize>`;
  }

  return createSoapEnvelope('GetMusicsRequest', body, SOAP_NAMESPACE_MUSICS);
}

export function createGetPlaylistsRequest(
  userId?: number,
  systemOnly?: boolean,
  musicId?: number,
  page?: number,
  pageSize?: number
): string {
  let body = '';
  if (userId !== undefined) {
    body += `<mus:userId>${userId}</mus:userId>`;
  }
  if (systemOnly !== undefined) {
    body += `<mus:systemOnly>${systemOnly}</mus:systemOnly>`;
  }
  if (musicId !== undefined) {
    body += `<mus:musicId>${musicId}</mus:musicId>`;
  }
  if (page !== undefined) {
    body += `<mus:page>${page}</mus:page>`;
  }
  if (pageSize !== undefined) {
    body += `<mus:pageSize>${pageSize}</mus:pageSize>`;
  }

  return createSoapEnvelope('GetPlaylistsRequest', body, SOAP_NAMESPACE_PLAYLISTS);
}

export function createGetPlaylistsByMusicRequest(musicId: number, page?: number, pageSize?: number): string {
  let body = '';
  body += `<mus:musicId>${musicId}</mus:musicId>`;
  if (page !== undefined) {
    body += `<mus:page>${page}</mus:page>`;
  }
  if (pageSize !== undefined) {
    body += `<mus:pageSize>${pageSize}</mus:pageSize>`;
  }

  return createSoapEnvelope('GetPlaylistsByMusicRequest', body, SOAP_NAMESPACE_PLAYLISTS);
}

export function getSoapHeaders(soapAction: string): { [key: string]: string } {
  return {
    'Content-Type': 'text/xml; charset=utf-8',
    'SOAPAction': soapAction,
  };
}

export function parseSoapResponse(xmlResponse: string): any {
  try {
    // Simple parsing - extrai dados entre tags
    const data: any = {};

    // Tenta extrair arrays de usuários, músicas ou playlists
    const userMatches = xmlResponse.match(/<ns2:users>([\s\S]*?)<\/ns2:users>/g);
    const musicMatches = xmlResponse.match(/<ns2:musics>([\s\S]*?)<\/ns2:musics>/g);
    const playlistMatches = xmlResponse.match(/<ns2:playlists>([\s\S]*?)<\/ns2:playlists>/g);

    if (userMatches) {
      data.users = userMatches;
    }
    if (musicMatches) {
      data.musics = musicMatches;
    }
    if (playlistMatches) {
      data.playlists = playlistMatches;
    }

    return data;
  } catch (error) {
    return null;
  }
}
