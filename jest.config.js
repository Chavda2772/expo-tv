/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  testMatch: ['**/*.test.ts'],
  clearMocks: true,
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          strict: true,
          module: 'commonjs',
          target: 'es2022',
          esModuleInterop: true,
          types: ['jest', 'node'],
          skipLibCheck: true,
        },
      },
    ],
  },
};
