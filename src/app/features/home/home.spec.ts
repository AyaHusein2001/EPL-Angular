import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { Home } from './home';

describe('Home', () => {
  it('should say the match list is coming when browsing matches', async () => {
    const fixture = TestBed.createComponent(Home);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);

    const button = await loader.getHarness(MatButtonHarness.with({ text: 'Browse matches' }));
    await button.click();

    const snackBar = await rootLoader.getHarness(MatSnackBarHarness);
    expect(await snackBar.getMessage()).toContain('coming soon');
  });
});
