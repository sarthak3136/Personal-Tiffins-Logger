// export const TOKEN_KEY = 'tiffin_token';

// export async function api(path, { method = 'GET', body } = {}) {
//   const token = localStorage.getItem(TOKEN_KEY);
//   let response;
//   try {
//     response = await fetch(path, {
//       method,
//       headers: {
//         ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
//         ...(token ? { Authorization: `Bearer ${token}` } : {}),
//       },
//       body: body !== undefined ? JSON.stringify(body) : undefined,
//     });
//   } catch {
//     throw new Error('Cannot reach the server. Is it running?');
//   }

//   const text = await response.text();
//   let data = {};
//   if (text) {
//     try {
//       data = JSON.parse(text);
//     } catch {
//       data = { error: 'Unexpected response from the server.' };
//     }
//   }

//   if (response.status === 401 && !path.startsWith('/api/auth/')) {
//     localStorage.removeItem(TOKEN_KEY);
//     if (!window.location.pathname.startsWith('/login')) {
//       window.location.assign('/login');
//     }
//   }

//   if (!response.ok) {
//     throw new Error(data.error || 'Request failed.');
//   }

//   return data;
// }


export const TOKEN_KEY = 'tiffin_token';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export async function api(path, { method = 'GET', body } = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  let response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the server. Is it running?');
  }

  const text = await response.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: 'Unexpected response from the server.' };
    }
  }

  if (response.status === 401 && !path.startsWith('/api/auth/')) {
    localStorage.removeItem(TOKEN_KEY);

    if (!window.location.pathname.startsWith('/login')) {
      window.location.assign('/login');
    }
  }

  if (!response.ok) {
    throw new Error(data.error || 'Request failed.');
  }

  return data;
}

