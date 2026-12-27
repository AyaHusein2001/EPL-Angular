import { TestBed } from '@angular/core/testing';
import { Avatar } from './avatar';
import { TeamCrest } from './team-crest';

describe('TeamCrest', () => {
  it("should show the team's crest, or a plain shield when there is none", async () => {
    const fixture = TestBed.createComponent(TeamCrest);
    fixture.componentRef.setInput('team', { id: 17, name: "Tala'ea El Gaish" });
    await fixture.whenStable();
    const image = () => (fixture.nativeElement as HTMLElement).querySelector('img');
    expect(image()!.getAttribute('src')).toBe('crests/talaea-el-gaish.webp');

    image()!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(image()).toBeNull();
    expect(fixture.nativeElement.querySelector('svg')).toBeTruthy();

    fixture.componentRef.setInput('team', { id: 2, name: 'Zamalek' });
    await fixture.whenStable();
    expect(image()!.getAttribute('src')).toBe('crests/zamalek.webp');
  });
});

describe('Avatar', () => {
  it('should show the photo, or the initials without one', async () => {
    const fixture = TestBed.createComponent(Avatar);
    const user = { firstName: 'Salma', lastName: 'Adel' };
    fixture.componentRef.setInput('user', user);
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('SA');

    fixture.componentRef.setInput('user', { ...user, photo: 'data:image/png;base64,AAAA' });
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('img').src).toBe('data:image/png;base64,AAAA');
  });
});
