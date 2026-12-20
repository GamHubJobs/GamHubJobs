# Release checklist and the way back

Nothing has been pushed or deployed. There are three separate releases. Each can wait for the others, except that **A comes first**.

## A. Supabase fix (urgent)
Follow `database/supabase/README.md`. It protects the site that is live now and needs no deployment.
**Way back:** grant only what is missing, as that guide shows. Never restore the old permissions: that reopens the flaws.

## B. The corrected current website
The branch also corrects the live site: honest messages for job posts and account deletion, sign-in fixes, closed jobs, admin page wording.

1. Decide whether the GitHub repository should be public. Its code, including these notes, will be readable if it is.
2. `npm run build` in the project root, then `npm test` in `tests/`.
3. Push the branch. Vercel may make a preview by itself. Check on it: sign in, a job page, the CV builder, the admin page.
4. Note the current production deployment in Vercel (**Deployments**), then merge.
5. Check the same pages on the live address, on a phone too.

**Way back:** Vercel > Deployments > the one you noted > **Promote to Production** (or Instant Rollback). It takes about a minute and touches no data.
Then `git revert` the merge, so the next push does not bring it back. The old version again says that accounts are deleted when they are not.

## C. The new app
### Staging
- [ ] `docs/STAGING.md`, with made-up data only
- [ ] `npm run check-setup` shows no problem
- [ ] All tests pass on the commit being deployed
- [ ] Two administrators, each with recovery codes kept safely

### Production, additionally
- [ ] Owner decisions in `docs/PRIVACY.md`, and the legal text reviewed. Then remove the draft notice in `client/src/pages/legal.jsx`
- [ ] A real virus scanner; `ACCEPT_UNSCANNED_CVS` is not set
- [ ] Daily backups, and one restore that was really tried
- [ ] New database, keys and passwords, not copied from staging
- [ ] A person who reads reports and knows how to suspend an account
- [ ] A plan for the 59 or so existing accounts. Supabase passwords cannot simply be copied, so people would choose a new one by email
- [ ] Online payment stays off until Modem Pay's documents and test keys are here

### Way back
1. Deploy the previous commit. Keep its name (`git tag`) before each release.
2. New fields are optional, so the previous version can read the new data. **One exception:** it does not know two-step verification and
   would let administrators in with a password only. Remove administrators first, or do not go back past this release.
   It also ignores "employers only", "nobody", the CV time limit and employer approval, so hidden profiles would show again.
3. Restore the database only if data is damaged: it loses everything since the backup. Restore into a new database, look at it, then switch.
4. Send people back to the current website, which keeps working by itself as long as it is not switched off. Do not switch it off in the first months.

## Every release
- [ ] `git status` is clean, and the branch is the one you mean
- [ ] `npm run test:repo` in `tests/` finds no secrets
- [ ] Root `npm run build` works, as Vercel runs it
- [ ] Tell people if something they use changes
