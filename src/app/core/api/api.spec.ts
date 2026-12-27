import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '@core/config/api-url';
import { Match, MatchInput } from '@shared/models/match.model';
import { Stadium, StadiumInput } from '@shared/models/stadium.model';
import { Team } from '@shared/models/team.model';
import { ProfileInput } from '@shared/models/user.model';
import { MatchApi } from './match-api';
import { ReservationApi } from './reservation-api';
import { StadiumApi } from './stadium-api';
import { TeamApi } from './team-api';
import { UserApi } from './user-api';

const API = 'http://api.test';
const TEAMS: Team[] = [
  { id: 1, name: 'Al Ahly' },
  { id: 2, name: 'Zamalek' },
  { id: 3, name: 'Pyramids' },
];
const NEW_STADIUM: StadiumInput = { name: 'Suez Stadium', city: 'Suez', rows: 5, seatsPerRow: 10 };
const STADIUMS: Stadium[] = [
  { id: 1, name: 'Cairo International Stadium', city: 'Cairo', rows: 10, seatsPerRow: 20 },
  { id: 2, ...NEW_STADIUM },
];
const NEW_MATCH: MatchInput = {
  homeTeamId: 3,
  awayTeamId: 1,
  stadiumId: 2,
  kickoff: '2027-03-01T20:00:00+02:00',
  mainReferee: 'Karim Mansour',
  linesmen: ['Tarek Adel', 'Hany Fouad'],
};
const MATCH: Match = { id: 7, ...NEW_MATCH };
const DETAILS = { ...MATCH, homeTeam: TEAMS[2], awayTeam: TEAMS[0], stadium: STADIUMS[1] };

describe('data services', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  const respond = (method: string, path: string, body: object) =>
    http.expectOne({ method, url: API + path }).flush(body);

  function respondWithRelated(): void {
    respond('GET', '/teams', TEAMS);
    respond('GET', '/stadiums', STADIUMS);
  }

  it('should read the users and approve one', async () => {
    const user = { id: 5, username: 'nour', status: 'pending' };
    const all = firstValueFrom(TestBed.inject(UserApi).list());
    respond('GET', '/users', [user]);
    expect(await all).toEqual([user]);

    const approved = firstValueFrom(TestBed.inject(UserApi).approve(5));
    respond('POST', '/users/5/approval', { ...user, status: 'approved' });
    expect((await approved).status).toBe('approved');
  });

  it('should read and update one user', async () => {
    const one = firstValueFrom(TestBed.inject(UserApi).get(5));
    respond('GET', '/users/5', { id: 5 });
    expect((await one).id).toBe(5);

    const profile: ProfileInput = {
      firstName: 'Nour',
      lastName: 'Samy',
      birthDate: '2000-01-01',
      gender: 'female',
      city: 'Cairo',
    };
    const updated = firstValueFrom(TestBed.inject(UserApi).update(5, profile));
    const call = http.expectOne({ method: 'PUT', url: `${API}/users/5` });
    expect(call.request.body).toEqual(profile);
    call.flush({ id: 5, ...profile });
    expect((await updated).firstName).toBe('Nour');
  });

  it('should save and remove a photo', async () => {
    const photo = 'data:image/png;base64,AAAA';
    const saved = firstValueFrom(TestBed.inject(UserApi).setPhoto(5, photo));
    const call = http.expectOne({ method: 'PUT', url: `${API}/users/5/photo` });
    expect(call.request.body).toEqual({ photo });
    call.flush({ id: 5, photo });
    expect((await saved).photo).toBe(photo);

    const removed = firstValueFrom(TestBed.inject(UserApi).removePhoto(5));
    respond('DELETE', '/users/5/photo', { id: 5 });
    expect((await removed).photo).toBeUndefined();
  });

  it('should remove a user', () => {
    const removed = vi.fn();
    TestBed.inject(UserApi).remove(5).subscribe({ complete: removed });
    http
      .expectOne({ method: 'DELETE', url: `${API}/users/5` })
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(removed).toHaveBeenCalledOnce();
  });

  it("should read the fan's reservations", async () => {
    const reservation = { id: 1, ticketNumber: 'EPL-1', userId: 3, matchId: 7, seats: ['A1'] };
    const result = firstValueFrom(TestBed.inject(ReservationApi).list());
    respond('GET', '/reservations', [reservation]);
    expect(await result).toEqual([reservation]);
  });

  it('should cancel a reservation', () => {
    const cancelled = vi.fn();
    TestBed.inject(ReservationApi).cancel(5).subscribe({ complete: cancelled });
    http
      .expectOne({ method: 'DELETE', url: `${API}/reservations/5` })
      .flush(null, { status: 204, statusText: 'No Content' });
    expect(cancelled).toHaveBeenCalledOnce();
  });

  it('should read one reservation and create another', async () => {
    const reservation = { id: 5, matchId: 7, seats: ['A1'] };
    const one = firstValueFrom(TestBed.inject(ReservationApi).get(5));
    respond('GET', '/reservations/5', reservation);
    expect(await one).toEqual(reservation);

    const input = { matchId: 7, seats: ['A1'] };
    const created = firstValueFrom(TestBed.inject(ReservationApi).create(input));
    const call = http.expectOne({ method: 'POST', url: `${API}/reservations` });
    expect(call.request.body).toEqual(input);
    call.flush(reservation);
    expect(await created).toEqual(reservation);
  });

  describe('MatchApi', () => {
    it('should list matches with their teams and stadium', async () => {
      const other: Match = { ...MATCH, id: 8, homeTeamId: 2, stadiumId: 1 };
      const result = firstValueFrom(TestBed.inject(MatchApi).list());
      respond('GET', '/matches', [MATCH, other]);
      respondWithRelated();
      expect(await result).toEqual([
        DETAILS,
        { ...other, homeTeam: TEAMS[1], awayTeam: TEAMS[0], stadium: STADIUMS[0] },
      ]);
    });

    it('should return an empty list when there are no matches', async () => {
      const result = firstValueFrom(TestBed.inject(MatchApi).list());
      respond('GET', '/matches', []);
      respondWithRelated();
      expect(await result).toEqual([]);
    });

    it('should read one match with its teams and stadium', async () => {
      const result = firstValueFrom(TestBed.inject(MatchApi).get(7));
      respond('GET', '/matches/7', MATCH);
      respondWithRelated();
      expect(await result).toEqual(DETAILS);
    });

    it('should pass on the 404 for an unknown match', async () => {
      const result = firstValueFrom(TestBed.inject(MatchApi).get(99)).catch((error) => error);
      respondWithRelated();
      http
        .expectOne(`${API}/matches/99`)
        .flush({ message: 'Not found.' }, { status: 404, statusText: 'Not Found' });
      const error = await result;
      expect(error).toBeInstanceOf(HttpErrorResponse);
      expect(error.status).toBe(404);
    });

    it.each([
      ['team', { homeTeamId: 50 }],
      ['team', { awayTeamId: 50 }],
      ['stadium', { stadiumId: 50 }],
    ])('should fail when a match refers to a missing %s: %j', async (kind, wrong) => {
      const result = firstValueFrom(TestBed.inject(MatchApi).get(7)).catch((error) => error);
      respond('GET', '/matches/7', { ...MATCH, ...wrong });
      respondWithRelated();
      expect((await result).message).toBe(`Match 7 refers to ${kind} 50, which does not exist.`);
    });

    it('should read the reserved seats of a match', async () => {
      const result = firstValueFrom(TestBed.inject(MatchApi).reservedSeats(7));
      respond('GET', '/matches/7/seats', ['A1', 'B12']);
      expect(await result).toEqual(['A1', 'B12']);
    });

    it('should create a match', async () => {
      const result = firstValueFrom(TestBed.inject(MatchApi).create(NEW_MATCH));
      const { request, flush } = expectWrite('POST', '/matches');
      expect(request.body).toEqual(NEW_MATCH);
      flush(MATCH);
      expect(await result).toEqual(MATCH);
    });

    it('should update a match by replacing it', async () => {
      const result = firstValueFrom(TestBed.inject(MatchApi).update(7, NEW_MATCH));
      const { request, flush } = expectWrite('PUT', '/matches/7');
      expect(request.body).toEqual(NEW_MATCH);
      flush(MATCH);
      expect(await result).toEqual(MATCH);
    });
  });

  describe('TeamApi', () => {
    it('should list teams', async () => {
      const result = firstValueFrom(TestBed.inject(TeamApi).list());
      respond('GET', '/teams', TEAMS);
      expect(await result).toEqual(TEAMS);
    });
  });

  describe('StadiumApi', () => {
    it('should list stadiums', async () => {
      const result = firstValueFrom(TestBed.inject(StadiumApi).list());
      respond('GET', '/stadiums', STADIUMS);
      expect(await result).toEqual(STADIUMS);
    });

    it('should create a stadium', async () => {
      const result = firstValueFrom(TestBed.inject(StadiumApi).create(NEW_STADIUM));
      const { request, flush } = expectWrite('POST', '/stadiums');
      expect(request.body).toEqual(NEW_STADIUM);
      flush(STADIUMS[1]);
      expect(await result).toEqual(STADIUMS[1]);
    });
  });

  function expectWrite(method: string, path: string) {
    const call = http.expectOne({ method, url: API + path });
    return { request: call.request, flush: (body: object) => call.flush(body) };
  }
});
