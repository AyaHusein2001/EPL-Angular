import { HttpContextToken } from '@angular/common/http';

/**
 * Marks a request the user did not ask for, such as a poll. The error interceptor then shows no
 * message for connection and server errors, which would come back every few seconds.
 */
export const BACKGROUND_REQUEST = new HttpContextToken(() => false);
