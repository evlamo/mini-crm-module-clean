# A sample sales week

After [starting the app](../README.md#try-it), use these examples in a fresh workspace. All entries are fictional. Every change stays on this computer.

## Build the directory

1. Choose **Companies**, then **Add company**. Enter `Sample Sign Shop` and save. Its count starts at zero.
2. Under **Contacts**, choose **Add contact**. Pick that shop and enter `Buyer 72`. Save, then search for `Sign`. You should see the alias and company together. Return to Companies and check that the count is one.
3. For a batch, save the lines below as a UTF-8 plain text file named `sample.csv`. Choose **Import CSV**, select the file and choose **Import contacts**. Both companies are created automatically. An existing company with the same spelling, ignoring case, is reused.

```csv
company,alias
Sample Lumber,Desk 81
"Sample Goods, West",Team 82
```

4. **Export CSV** downloads the full directory, regardless of the current search. Companies without contacts use an empty alias. Leave the alias blank only to import a company by itself. Importing it into another empty workspace recreates the directory, not deals or drafts. Repeating an alias stops the entire import. To retry a failed import, correct the file first.

## Follow a deal

1. Open **Pipeline**, choose **Add deal** and enter `Sign repair`. Pick **Buyer 72** and enter `1250.75` without a dollar sign or commas.
2. Save. Find the card under **New**. Choose **Qualified**, then **Move**. Repeat for **Quoted**. Compare each column's count and subtotal before and after.
3. After a decision, choose **Won** or **Lost** and confirm. Cancel if unsure. A closed deal stays visible, loses its move control and no longer counts toward open business.

## Plan and review follow-ups

1. Open **Templates**, then **New template**. Name it `Sign check`. Leave the first day at zero. Use <code>Estimate for &#123;&#123;company&#125;&#125;</code> as the subject and <code>Hi &#123;&#123;alias&#125;&#125;, does the scope look right?</code> as the message.
2. Select **Add step**. Set day 3, subject `Any questions?` and message `Would another visit help?` Save the template. Offsets count from the start date, not from the previous step.
3. Under **Preview queue**, select **Create previews**, choose **Sign check**, today's date and **Buyer 72**. Select **Build previews**. You should see two new entries. The first is due now; the next is due three days later.
4. Open the first subject. Check the shop name and alias. Select **Mark reviewed**. It moves to the reviewed section at the bottom. Nothing leaves the app. The second preview stays pending.
5. To try a group, build the same series for **Desk 81** and **Team 82**. Repeat selections for the same template and start date are refused, even if previously reviewed.

![An expanded preview with sample copy](queue.png)

Use Tab to reach controls, Enter to open a subject or activate a button, and Escape to dismiss a dialog. On a phone-sized screen the deal columns stack in stage order. The interface follows the system light or dark setting.
