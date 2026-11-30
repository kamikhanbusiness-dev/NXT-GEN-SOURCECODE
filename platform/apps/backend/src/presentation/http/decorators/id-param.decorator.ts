import { Param, ParseUUIDPipe } from '@nestjs/common';

/** Route param that must be a UUID (400 VALIDATION_FAILED otherwise). Defaults to `:id`. */
export const Id = (name = 'id') => Param(name, new ParseUUIDPipe());
