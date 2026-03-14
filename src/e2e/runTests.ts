// src/e2e/runTests.ts
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { runTests } from '@vscode/test-electron';

async function main() {
  try {
    const extensionDevelopmentPath = path.resolve(__dirname, '../../');
    const extensionTestsPath = path.resolve(__dirname, './suite/index');

    // Copy sakila.db to temp dir so tests can mutate it freely
    const fixturesDir = path.join(os.tmpdir(), 'sqlite-explorer-e2e-fixtures');
    if (!fs.existsSync(fixturesDir)) fs.mkdirSync(fixturesDir, { recursive: true });

    // sakila.db must exist at docs/sakila.db (gitignored).
    // If missing, generate a minimal one for testing.
    // NOTE: If `postinstall` rebuilt better-sqlite3 for Electron, `require` here
    // (running in Node) may fail. In that case, run `npm rebuild better-sqlite3`
    // before E2E tests, or generate sakila.db via a separate script.
    const sakilaSource = path.join(extensionDevelopmentPath, 'docs', 'sakila.db');
    if (!fs.existsSync(sakilaSource)) {
      const Database = require('better-sqlite3');
      const db = new Database(sakilaSource);
      db.exec(`
        CREATE TABLE actor (actor_id INTEGER PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL, last_update TEXT NOT NULL);
        CREATE TABLE film (film_id INTEGER PRIMARY KEY, title TEXT NOT NULL, description TEXT, release_year INTEGER);
        CREATE TABLE category (category_id INTEGER PRIMARY KEY, name TEXT NOT NULL, last_update TEXT NOT NULL);
        CREATE TABLE customer (customer_id INTEGER PRIMARY KEY, first_name TEXT NOT NULL, last_name TEXT NOT NULL);
        CREATE TABLE rental (rental_id INTEGER PRIMARY KEY, rental_date TEXT NOT NULL, customer_id INTEGER REFERENCES customer(customer_id));
        CREATE VIEW customer_list AS SELECT customer_id AS ID, first_name || ' ' || last_name AS name FROM customer;
        CREATE VIEW film_list AS SELECT film_id AS FID, title FROM film;
        CREATE VIEW staff_list AS SELECT 1 AS ID, 'Staff' AS name;
        CREATE INDEX idx_actor_last_name ON actor(last_name);
        CREATE INDEX idx_fk_country_id ON customer(customer_id);
      `);
      const insertActor = db.prepare('INSERT INTO actor VALUES (?, ?, ?, ?)');
      const firstNames = ['PENELOPE','NICK','ED','JENNIFER','JOHNNY','BETTE','GRACE','MATTHEW','JOE','CHRISTIAN'];
      const lastNames = ['GUINESS','WAHLBERG','CHASE','DAVIS','LOLLOBRIGIDA','NICHOLSON','MOSTEL','JOHANSSON','SWANK','AKROYD'];
      const insertMany = db.transaction(() => {
        for (let i = 1; i <= 200; i++) {
          insertActor.run(i, firstNames[i % firstNames.length], lastNames[i % lastNames.length], '2006-02-15');
        }
      });
      insertMany();
      const cats = ['Action','Animation','Children','Classics','Comedy','Documentary','Drama','Family','Foreign','Games','Horror','Music','New','Sci-Fi','Sports','Travel'];
      const insertCat = db.prepare('INSERT INTO category VALUES (?, ?, ?)');
      cats.forEach((c, i) => insertCat.run(i + 1, c, '2006-02-15'));
      db.close();
    }
    fs.copyFileSync(sakilaSource, path.join(fixturesDir, 'sakila.db'));

    fs.writeFileSync(path.join(fixturesDir, 'corrupt.db'), Buffer.from('this is not a sqlite database'));

    const Database = require('better-sqlite3');
    const emptyDb = new Database(path.join(fixturesDir, 'empty.db'));
    emptyDb.close();

    await runTests({
      extensionDevelopmentPath,
      extensionTestsPath,
      launchArgs: [
        '--disable-extensions',
        '--disable-gpu',
      ],
      extensionTestsEnv: {
        SQLITE_E2E_FIXTURES: fixturesDir,
      },
    });
  } catch (err) {
    console.error('Failed to run tests:', err);
    process.exit(1);
  }
}

main();
