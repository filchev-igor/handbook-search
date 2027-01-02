// The server of these tests sends no Content-Security-Policy, so the page gets the one of Nginx, from its own file.
import { readFile } from 'node:fs/promises';

import { expect, type Page, test } from '@playwright/test';

import { findAskButton, findQuestionBox, findSourceLink, ON_CALL_QUESTION } from './askPage';

const NGINX_TEMPLATE_URL = new URL('../docker/default.conf.template', import.meta.url);
const POLICY_PATTERN = /^add_header Content-Security-Policy "([^"]+)" always;$/m;

const readNginxPolicy = async () => {
  const template = await readFile(NGINX_TEMPLATE_URL, 'utf8');
  const [, policy] = POLICY_PATTERN.exec(template) ?? [];

  if (!policy) {
    throw new Error('default.conf.template has no Content-Security-Policy');
  }

  return policy;
};

const openPageWithPolicy = async (page: Page) => {
  const policy = await readNginxPolicy();

  await page.route('/', async (route) => {
    const response = await route.fetch();
    const headers = { ...response.headers(), 'content-security-policy': policy };

    await route.fulfill({ response, headers });
  });

  // Before any script of the page: zod would try `new Function` while the page loads.
  await page.addInitScript(() => {
    const violations: string[] = [];

    Object.assign(window, { violations });
    document.addEventListener('securitypolicyviolation', (event) => {
      const violation = `${event.effectiveDirective}: ${event.blockedURI}`;

      violations.push(violation);
    });
  });

  await page.goto('/');
};

const readViolations = async (page: Page) => {
  return page.evaluate(() => Reflect.get(window, 'violations') as string[]);
};

/** Refused on purpose: shows that the policy works and that the test sees what it refuses. */
const addInlineScript = async (page: Page) => {
  await page.evaluate(() => {
    const script = document.createElement('script');

    script.append('0');
    document.head.append(script);
  });
};

test('does nothing that the policy of Nginx refuses, from the load to the answer', async ({ page }) => {
  await openPageWithPolicy(page);
  await findQuestionBox(page).fill(ON_CALL_QUESTION);
  await findAskButton(page).click();
  await expect(findSourceLink(page)).toBeVisible();

  const violations = await readViolations(page);

  expect(violations).toEqual([]);

  await addInlineScript(page);
  await expect.poll(() => readViolations(page)).toHaveLength(1);
});
