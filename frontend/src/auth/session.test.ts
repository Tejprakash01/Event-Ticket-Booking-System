import { alice, fakeToken } from '../test/fixtures';
import { clearSession, loadSession, saveSession } from './session';

describe('stored session', () => {
  it('round-trips a session through localStorage', () => {
    const session = { token: fakeToken(), user: alice };
    saveSession(session);

    expect(loadSession()).toEqual(session);
  });

  it('is empty when nothing is stored', () => {
    expect(loadSession()).toBeNull();
  });

  it('drops a session whose token has already expired', () => {
    saveSession({ token: fakeToken(-60), user: alice });

    expect(loadSession()).toBeNull();
    expect(localStorage.getItem('session')).toBeNull();
  });

  it('ignores corrupt stored data instead of crashing', () => {
    localStorage.setItem('session', '{not json');
    expect(loadSession()).toBeNull();

    localStorage.setItem('session', JSON.stringify({ token: 'not-a-jwt', user: alice }));
    expect(loadSession()).toBeNull();
  });

  it('clears the session', () => {
    saveSession({ token: fakeToken(), user: alice });
    clearSession();

    expect(loadSession()).toBeNull();
  });
});
