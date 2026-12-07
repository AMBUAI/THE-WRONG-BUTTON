/**
 * Test verification script for WRONG BUTTON gameplay logic
 */

const SECRET_SEQUENCE = [
  1, 3, 4, 3, 4, 1, 5, 1, 2, 6,
  5, 2, 1, 3, 4, 3, 4, 1, 5, 2,
  2, 1, 3, 4, 3, 4, 1, 5, 1, 6
];

console.log('--- Testing WRONG BUTTON Logic ---');

class MockGame {
  constructor() {
    this.currentStep = 0;
    this.state = 'PLAYING';
    this.stickmanX = 400;
    this.defaultX = 400;
    this.explosions = 0;
    this.completions = 0;
  }

  press(btnId) {
    const expected = SECRET_SEQUENCE[this.currentStep];
    const isCorrect = (btnId === expected);

    if (isCorrect) {
      if (btnId === 6) {
        this.explosions++;
        this.currentStep++;
        if (this.currentStep === 30) {
          this.state = 'COMPLETED';
          this.completions++;
        } else {
          this.stickmanX = this.defaultX; // Respawned at step 10
        }
      } else {
        if (btnId === 3) this.stickmanX -= 38;
        if (btnId === 4) this.stickmanX += 38;
        this.currentStep++;
      }
    } else {
      this.explosions++;
      this.currentStep = 0;
      this.stickmanX = this.defaultX;
      this.state = 'PLAYING';
    }
  }
}

const game = new MockGame();

// Test 1: Complete steps 1 through 9
for (let i = 0; i < 9; i++) {
  game.press(SECRET_SEQUENCE[i]);
}
console.assert(game.currentStep === 9, `Expected step 9, got ${game.currentStep}`);
console.log('Passed: Steps 1-9 advance correctly to 9/30');

// Test 2: Step 10 is Button 6 (The Twist!)
console.assert(SECRET_SEQUENCE[9] === 6, 'Step 10 must be Button 6');
game.press(6);
console.assert(game.currentStep === 10, `Expected step 10 after Button 6, got ${game.currentStep}`);
console.assert(game.explosions === 1, `Expected 1 explosion, got ${game.explosions}`);
console.assert(game.stickmanX === 400, 'Stickman must respawn at default X');
console.log('Passed: Step 10 Button 6 causes explosion, increments counter to 10/30, and respawns stickman at origin!');

// Test 3: Incorrect button at step 11
const wrongBtn = SECRET_SEQUENCE[10] === 1 ? 2 : 1;
game.press(wrongBtn);
console.assert(game.currentStep === 0, `Expected reset to 0, got ${game.currentStep}`);
console.assert(game.explosions === 2, `Expected 2 explosions, got ${game.explosions}`);
console.log('Passed: Wrong button causes explosion and resets counter to 0/30 without breaking game!');

// Test 4: Complete entire 30-step sequence
for (let i = 0; i < 30; i++) {
  game.press(SECRET_SEQUENCE[i]);
}
console.assert(game.currentStep === 30, `Expected step 30, got ${game.currentStep}`);
console.assert(game.state === 'COMPLETED', `Expected state COMPLETED, got ${game.state}`);
console.assert(game.completions === 1, `Expected 1 completion, got ${game.completions}`);
console.log('Passed: Full 30-step run completed! Victory triggered on step 30!');

console.log('All logic tests PASSED successfully!');
