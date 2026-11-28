import { Request as ExpressRequest, Response } from 'express';

import { UserDTO } from '../service/dto/user.dto';

export interface Request extends ExpressRequest {
  user?: UserDTO;
  // Express always sets the response of a request
  res: Response;
}
