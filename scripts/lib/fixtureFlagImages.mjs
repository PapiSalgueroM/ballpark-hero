/** Keep presentation-only flag images local during offline gameplay walks. */
export function fixtureFlagImages(context) {
  return context.route('https://flagcdn.com/**', route => route.fulfill({
    status: 200,
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16" fill="#777"/></svg>',
  }));
}
