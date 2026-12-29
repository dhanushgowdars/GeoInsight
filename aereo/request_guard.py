"""Bounds what one request can send, and keeps shared caches away from results.

Without this, Starlette writes a whole multipart body to disk before the upload
handler can look at its size.
"""
from __future__ import annotations

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

UPLOAD_PATH = '/api/files/'
UPLOAD_DETAIL = 'Upload must be nonempty and <= 10 MiB'


class _BodyTooLarge(Exception):
    pass


class RequestGuardMiddleware:
    """`upload_bytes` is for the upload route, `other_bytes` for every other request."""

    def __init__(self, app, *, upload_bytes: int, other_bytes: int = 64 * 1024):
        self.app = app
        self.upload_bytes = upload_bytes
        self.other_bytes = other_bytes

    async def __call__(self, scope, receive, send):
        if scope['type'] != 'http':
            return await self.app(scope, receive, send)
        path = scope.get('path', '')
        upload = path == UPLOAD_PATH
        limit = self.upload_bytes if upload else self.other_bytes
        refusal = JSONResponse(
            {'detail': UPLOAD_DETAIL if upload else 'Request body is too large'},
            status_code=413, headers={'Connection': 'close', 'Cache-Control': 'no-store'},
        )

        declared = Headers(scope=scope).get('content-length', '')
        if declared.isdigit() and int(declared) > limit:
            return await refusal(scope, receive, send)

        received = 0
        exceeded = started = False

        async def bounded_receive():
            # The declared length can be missing or wrong, so the bytes are counted too.
            nonlocal received, exceeded
            message = await receive()
            if message['type'] == 'http.request':
                received += len(message.get('body', b''))
                if received > limit:
                    exceeded = True
                    raise _BodyTooLarge
            return message

        async def guarded_send(message):
            nonlocal started
            if exceeded and not started:
                # The framework answers a failed body with 400. The refusal below replaces it.
                return
            if message['type'] == 'http.response.start':
                started = True
                if path.startswith('/api/'):
                    # Results belong to whoever holds the file ID, never to a shared cache.
                    MutableHeaders(scope=message).setdefault('Cache-Control', 'no-store')
            await send(message)

        try:
            await self.app(scope, bounded_receive, guarded_send)
        except Exception:
            if not exceeded or started:
                raise
        if exceeded and not started:
            await refusal(scope, receive, send)
