function request(path, options = {}, callback) {
  const headers = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  Promise.resolve()
    .then(() =>
      fetch(path, {
        method: options.method ?? 'GET',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      })
    )
    .then((res) =>
      res.json().then((payload) => {
        if (!res.ok || !payload.success) {
          throw new Error(payload.message || `Request failed (${res.status})`);
        }
        return payload;
      })
    )
    .then((payload) => ({ error: null, payload }))
    .catch((error) => ({ error }))
    .then(({ error, payload }) => callback(error, payload));
}

export const api = {
  login(email, password, callback) {
    request(
      '/api/auth/login',
      {
        method: 'POST',
        body: { email, password },
      },
      callback
    );
  },

  register(name, email, password, callback) {
    request(
      '/api/auth/register',
      {
        method: 'POST',
        body: { name, email, password },
      },
      callback
    );
  },

  fetchDrinks(params = {}, callback) {
    const qs = new URLSearchParams();
    if (params.category && params.category !== 'All') {
      qs.set('category', params.category);
    }
    if (params.isIced === 'iced') {
      qs.set('isIced', 'true');
    } else if (params.isIced === 'hot') {
      qs.set('isIced', 'false');
    }
    if (params.search && params.search.trim().length > 0) {
      qs.set('search', params.search.trim());
    }
    if (params.sort && params.sort !== 'featured') {
      qs.set('sort', params.sort);
    }
    const query = qs.toString();
    request(`/api/menu${query ? `?${query}` : ''}`, {}, callback);
  },

  createDrink(token, drink, callback) {
    request(
      '/api/menu',
      {
        method: 'POST',
        token,
        body: drink,
      },
      callback
    );
  },

  // Uses PUT strictly (never PATCH)
  updateDrink(token, id, updates, callback) {
    request(
      `/api/menu/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        token,
        body: updates,
      },
      callback
    );
  },

  deleteDrink(token, id, callback) {
    request(
      `/api/menu/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        token,
      },
      callback
    );
  },

  placeOrder(token, payload, callback) {
    request(
      '/api/orders',
      {
        method: 'POST',
        token,
        body: payload,
      },
      callback
    );
  },

  fetchMyOrders(token, callback) {
    request(
      '/api/orders/my',
      {
        method: 'GET',
        token,
      },
      callback
    );
  },

  fetchAllOrders(token, status, callback) {
    const query = status && status !== 'All' ? `?status=${encodeURIComponent(status)}` : '';
    request(
      `/api/manager/orders${query}`,
      {
        method: 'GET',
        token,
      },
      callback
    );
  },

  // Uses PUT strictly (never PATCH)
  updateOrderStatus(token, orderId, status, callback) {
    request(
      `/api/manager/orders/${encodeURIComponent(orderId)}/status`,
      {
        method: 'PUT',
        token,
        body: { status },
      },
      callback
    );
  },

  fetchDashboardSummary(token, callback) {
    request(
      '/api/manager/summary',
      {
        method: 'GET',
        token,
      },
      callback
    );
  },

  fetchShiftLogs(token, callback) {
    request(
      '/api/manager/shifts',
      {
        method: 'GET',
        token,
      },
      callback
    );
  },

  saveShiftLog(token, callback) {
    request(
      '/api/reports/shift-log',
      {
        method: 'POST',
        token,
      },
      callback
    );
  },

  startShift(token, payload = {}, callback) {
    request('/api/manager/shifts', { method: 'POST', token, body: payload }, callback);
  },

  closeShift(token, id, payload = {}, callback) {
    request(
      `/api/manager/shifts/${encodeURIComponent(id)}/close`,
      { method: 'PATCH', token, body: payload },
      callback
    );
  },

  downloadSalesGzip(token, callback) {
    Promise.resolve()
      .then(() =>
        fetch('/api/manager/sales/export', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
      )
      .then((res) => {
        if (!res.ok) {
          const message = `Export failed (${res.status})`;
          return res.json().then(
            (errBody) => {
              throw new Error((errBody && errBody.message) || message);
            },
            () => {
              throw new Error(message);
            }
          );
        }
        return res.blob();
      })
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'bean-and-byte-sales.csv.gz';
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return { error: null, result: undefined };
      })
      .catch((error) => ({ error }))
      .then(({ error, result }) => callback(error, result));
  },
};
