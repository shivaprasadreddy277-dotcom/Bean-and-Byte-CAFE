function sendSuccess(res, statusCode, data, message = 'OK') {
  res.status(statusCode).json({
    success: true,
    data,
    message,
  });
}

function sendError(res, statusCode, message, errors) {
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

function isSafeImageUrl(url) {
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

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatINR(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

module.exports = { sendSuccess, sendError, isSafeImageUrl, escapeRegex, formatINR };
