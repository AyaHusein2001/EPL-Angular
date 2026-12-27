export type Role = 'administrator' | 'manager' | 'fan';

/** Roles a person can ask for when registering. Administrators exist only in the seed. */
export type RegistrationRole = Exclude<Role, 'administrator'>;

export type UserStatus = 'pending' | 'approved';

export type Gender = 'male' | 'female';

/** A user as the API returns it. The password hash never leaves the server. */
export interface User {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  /** Calendar date, `YYYY-MM-DD`. */
  birthDate: string;
  gender: Gender;
  city: string;
  address?: string;
  email: string;
  role: Role;
  status: UserStatus;
  /** A small picture as a `data:` address. */
  photo?: string;
}

/** The details a person can change after registering. */
export type PersonalData = Pick<
  User,
  'firstName' | 'lastName' | 'birthDate' | 'gender' | 'city' | 'address'
>;

/** What a person sends to change their profile. A new password needs the current one. */
export interface ProfileInput extends PersonalData {
  currentPassword?: string;
  newPassword?: string;
}

/** What a person sends to register. */
export interface Registration extends Omit<User, 'id' | 'role' | 'status' | 'photo'> {
  password: string;
  role: RegistrationRole;
}
