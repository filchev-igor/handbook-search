// The server of these tests sends no Content-Security-Policy, so the page gets the one of Nginx, from its own file.
import { readFile } from 'node:fs/promises';

import { expect, type Page, type Route, test } from '@playwright/test';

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

const handlePageRequest = async (route: Route) => {
  const policy = await readNginxPolicy();
  const response = await route.fetch();
  const headers = { ...response.headers(), 'content-security-policy': policy };

  await route.fulfill({ response, headers });
};

/** Runs inside the page, so it can use nothing from this file. */
const recordViolations = () => {
  const violations: string[] = [];

  const handlePolicyViolation = (event: SecurityPolicyViolationEvent) => {
    const violation = `${event.effectiveDirective}: ${event.blockedURI}`;

    violations.push(violation);
  };

  Object.assign(window, { violations });
  document.addEventListener('securitypolicyviolation', handlePolicyViolation);
};

/** Runs inside the page. The policy refuses it: shows that the policy works and that the test sees what it refuses. */
const addInlineScript = () => {
  const script = document.createElement('script');

  script.append('0');
  document.head.append(script);
};

const readViolations = async (page: Page) => {
  return page.evaluate(() => Reflect.get(window, 'violations') as string[]);
};

test('does nothing that the policy of Nginx refuses, from the load to the answer', async ({ page }) => {
  await page.route('/', handlePageRequest);
  // Before any script of the page: zod would try `new Function` while the page loads.
  await page.addInitScript(recordViolations);
  await page.goto('/');

  await findQuestionBox(page).fill(ON_CALL_QUESTION);
  await findAskButton(page).click();
  await expect(findSourceLink(page)).toBeVisible();

  const violations = await readViolations(page);

  expect(violations).toEqual([]);

  await page.evaluate(addInlineScript);
  await expect.poll(() => readViolations(page)).toHaveLength(1);
});
