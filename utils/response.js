export function sendSuccess(res, statusCode, data, message = 'OK') {
  res.status(statusCode).json({
    success: true,
    data,
    message,
  });
}

export function sendError(res, statusCode, message, errors) {
  const body = {
    success: false,
    data: null,
    message,
  };
  if (errors !== undefined) {
    body.errors = errors;
  }
  res.status(statusCode).json(body);
}

export function isSafeImageUrl(url) {
  if (!url || url.trim() === '') return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}
