import type { Server } from 'node:http';

import type { INestApplication } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

/**
 * Once the server has stopped listening, each connection is closed the moment it falls idle, as
 * Go's server does when it shuts down.
 *
 * Nest's last step in stopping is `server.close()`, which closes the connections idle at that
 * moment and waits for the rest. A connection still busy then, with a live stream that is ending
 * for instance, is kept alive once its answer is done, and Node goes on answering whatever comes
 * next on it. The dashboard's `/v1` proxy keeps its connections, and its EventSource reconnects 3
 * seconds after a stream ends, inside Node's 5-second keep-alive timeout, so the old process
 * answered again and again and never exited (decision 460). A host's load balancer does the same on
 * a deploy. A request in flight still finishes: `forceCloseConnections` would also close these,
 * but by cutting requests mid-way, a sale or a checkout among them.
 */
export function closeConnectionsOnceStopped(app: INestApplication): void {
  const server = app.getHttpServer() as Server;

  app.use((_request: Request, response: Response, next: NextFunction) => {
    // Node frees the connection on `finish` before this runs, so it counts as idle here.
    response.once('finish', () => {
      if (!server.listening) {
        server.closeIdleConnections();
      }
    });
    next();
  });
}
