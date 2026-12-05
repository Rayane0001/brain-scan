// size-exempt: test data, copied verbatim from the team corpus.
// Source: moteur/data/gitlab.json on origin/main (faits, sections, liens only), itself extracted from
// Handbook GitLab, commit 48b3719 (5 déc. 2026) — https://gitlab.com/gitlab-com/content-sites/handbook/-/tree/48b3719201dd36b01499c7bddb5294ca7b8eef21
// Licence: MIT, © GitLab B.V. Copy kept for tests only, so they do not depend on a data file this branch does not own.
import type { DonneesCerveau } from '@brainscan/moteur/types.ts';

export const gitlab: Pick<DonneesCerveau, 'faits' | 'sections' | 'liens'> = {
	"faits": [
		{
			"id": "F-gl-repas-equipe",
			"sujet": "Plafond par personne d'un repas d'équipe (team meal)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-accounts-payable-corp-credit-cards-3-permissible-items",
					"valeur": "100",
					"citation": "Team meals of up to 20 people which should not exceed $100 per person"
				},
				{
					"section": "S-finance-expenses-traveling-team-events-and-meals",
					"valeur": "80",
					"citation": "$80 limit per person per meal"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-delai-depense",
			"sujet": "Délai pour déclarer une note de frais (expense claim)",
			"unite": "jours",
			"enonces": [
				{
					"section": "S-finance-expenses-3-general-guidelines",
					"valeur": "90",
					"citation": "Expense claims over 90 days from purchase date will not be reimbursed"
				},
				{
					"section": "S-finance-spending-company-money-guidelines",
					"valeur": "90",
					"citation": "expense claims over 90 days from purchase date will not be reimbursed"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-justificatif",
			"sujet": "Montant à partir duquel un justificatif est exigé aux États-Unis (receipt)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-3-general-guidelines",
					"valeur": "50",
					"citation": "US Team Members are required to only submit receipts for any expenses over $50 USD"
				},
				{
					"section": "S-finance-accounts-payable-corp-credit-cards-2-general-guidelines",
					"valeur": "50",
					"citation": "anything over $50"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-cadeau",
			"sujet": "Plafond d'un cadeau pour un événement de vie (gift)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-accounts-payable-corp-credit-cards-3-permissible-items",
					"valeur": "125",
					"citation": "Gifts can be purchased for significant life events up to $125 USD"
				},
				{
					"section": "S-finance-expenses-team-member-significant-life-events-and-team-member-gifts",
					"valeur": "125",
					"citation": "Qualified gifts are capped at $125 per transaction"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-hotel",
			"sujet": "Plafond d'une nuit d'hôtel (hotel)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-hotels",
					"valeur": "300",
					"citation": "Hotel stays are reimbursable up to $300 USD"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-repas-voyage",
			"sujet": "Plafond des repas en déplacement, par jour (meals while traveling)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-meals-company-provided-while-traveling",
					"valeur": "120",
					"citation": "up to $120 USD (or local equivalent currency) per day"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-equipement",
			"sujet": "Budget d'équipement du bureau à domicile pour un nouvel arrivant (home office)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-equipment",
					"valeur": "1,500",
					"citation": "new hires will receive a 1,500 USD (or equivalent local currency) stipend"
				},
				{
					"section": "S-finance-expenses-6-purchase-cards",
					"valeur": "1,500",
					"citation": "$1,500 USD (or local currency equivalent) stipend"
				},
				{
					"section": "S-people-group-general-onboarding-tanewki-tips-equipment-and-expenses",
					"valeur": "1,500",
					"citation": "All new team members receive $1,500 USD (or local equivalent)"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-plafond-mensuel",
			"sujet": "Plafond mensuel des dépenses remboursées (monthly limit)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-3-general-guidelines",
					"valeur": "10K",
					"citation": "The maximum monthly limit to be reimbursed is $10K USD"
				},
				{
					"section": "S-finance-accounts-payable-corp-credit-cards-5-out-of-policy-transactions",
					"valeur": "10K",
					"citation": "the allotted monthly $10K USD (or local currency) limit"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-achat-navan",
			"sujet": "Montant maximal d'un achat déclaré dans Navan",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-3-general-guidelines",
					"valeur": "5,000",
					"citation": "Expense claims for a single item up to $5,000 can be expensed via Navan"
				},
				{
					"section": "S-finance-expenses-marketing-related-expenses",
					"valeur": "5,000",
					"citation": "Up to $5,000 can be expensed via Navan"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-mdp",
			"sujet": "Longueur minimale d'un mot de passe (password)",
			"unite": "caractères",
			"enonces": [
				{
					"section": "S-security-policies-and-standards-password-standard-password-requirements",
					"valeur": "12",
					"citation": "Minimum Length = 12 characters"
				},
				{
					"section": "S-security-policies-and-standards-password-standard-system-password-configuration-requirements",
					"valeur": "12",
					"citation": "the minimum password length needs to be set to 12 characters"
				}
			],
			"verite": null,
			"tranche_par": null
		},
		{
			"id": "F-gl-internet-voyage",
			"sujet": "Internet en déplacement, par jour (internet while traveling)",
			"unite": "USD",
			"enonces": [
				{
					"section": "S-finance-expenses-internet-travelling",
					"valeur": "50",
					"citation": "reimbursable for up to $50 USD (or local equivalent currency) per day"
				}
			],
			"verite": null,
			"tranche_par": null
		}
	],
	"sections": [
		{
			"id": "S-finance-accounts-payable-corp-credit-cards-3-permissible-items",
			"page": "Navan Purchasing Card",
			"titre": "3. Permissible Items",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/accounts-payable/corp-credit-cards.md#L39-L68",
			"commit": "48b3719",
			"texte": "**Team Building Activities/Off Site/Event costs**\n\n- Examples of permissible costs under $5,000 USD include fees related to the registration of team building and off site event activities, dinners, deposits for team building activities, and room rentals.\n- Team meals of up to 20 people which should not exceed $100 per person\n\n**Gifts for Significant Life Events**\n\n- Gifts can be purchased for significant life events up to $125 USD.\n- Managers are able to send gifts and flowers on behalf of their team members in acknowledgment of significant life events such as well wishes ahead of surgery, or the loss of a loved one. Baby gifts are not reimbursable as GitLab already sends them a gift.\n- Managers can facilitate the ordering of flowers or gifts for delivery.\n- Executive Business Assistants are permitted to purchase gifts for team member significant life events on behalf of their managers.  An email or Slack pre-approval from their manager must be attached to the expense to be reimbursed.\n- Gift cards for team members are not allowed for these gifts.\n- Please reference the [Gift Handbook Page](/handbook/people-group/celebrations).\n- Note that these Expenses are tracked by department, thus whoever submits these expenses must be in the same department as the team member receiving the gift.\n\n**Co-Working Hub Office Supplies**\n\nOffice supplies and small equipment purchases for GitLab-designated co-working hubs are permissible under the physical card policy. This includes everyday consumables and minor operational items required to maintain a functional shared workspace. Purchases must be:\n\n- Necessary for hub operations\n- Approved by the designated hub owner or responsible EBA\n- Not intended for personal use\n\n**Shipping & Postage Fees**\n\n- Shipping for items related to events, prizes, gifts for significant life events.\n- Details for SWAG shipping can be found in the [merchandise workflow](/handbook/marketing/brand-experience/merchandise-handling/#swag-shop)."
		},
		{
			"id": "S-finance-expenses-traveling-team-events-and-meals",
			"page": "Global Travel and Expense Policy",
			"titre": "Traveling: Team Events and Meals",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L241-L252",
			"commit": "48b3719",
			"texte": "- To be used for team activities and food/beverages.\n- Each Team Member must submit their own receipts for reimbursement, so ensure to separate billing when going to meals with groups of Team Members. If this is not practicable to do due to the group size, then the most senior Team Member present should pay the bill and submit for reimbursement.\n- $80 limit per person per meal.\n- Tips are acceptable up to 20% and should be detailed accordingly in the description box. This should be included in the final price to stay within the Policy limits. For US team members, cash tips under $50 do not need a receipt.\n- Please also add a description for the trip/reason for travel.\n\n{{% panel header=\"**Coding**\" header-bg=\"green\" %}}\n**Expense Type / Navan Policy Category:** Traveling: Team Events and meals\n{{% /panel %}}"
		},
		{
			"id": "S-finance-expenses-3-general-guidelines",
			"page": "Global Travel and Expense Policy",
			"titre": "3. General Guidelines",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L51-L71",
			"commit": "48b3719",
			"texte": "- Team members should submit receipts for every business expense. For Non-US Team Members, receipts are required for all expenses. US Team Members are required to only submit receipts for any expenses over $50 USD.  Receipts must contain vendor name, date of purchase, listing of what was purchased, and contains a full breakout of the subtotal and tax amounts. Snapshot from phone/computer screen of Applications, Card/Bank Statements are not an acceptable form of receipt.\n- Team Members are not allowed to expense items on behalf of their managers.\n- Expenses for gifts and entertainment must be incurred and reimbursed in accordance with GitLab's [Gifts & Entertainment Policy](/handbook/legal/policies/gifts-contributions/#gifts-and-entertainment-policy) and [Antibribery Policy](/handbook/legal/anti-corruption-policy/).\n- Expense claims for a single item up to $5,000 can be expensed via Navan. >$5,000 needs to go through the procurement process in Zip.\n- Expense claims over 90 days from purchase date will not be reimbursed unless approved by the Manager.\n- Navan Description box: Expense items must have a description filled out. This box is showing as optional but we require this to be filled in. This helps to correctly record the transaction and assist any reporting purposes downstream.\n  - When filling in the description box , we ask for you to enter details of the expense so anyone looking at the line on a report can tell immediately (without the need of looking at the receipt) what the expense relates to and why it is claimed.\n  - Please fill in the description box with details like : Items Purchased/Claimed, Period service relates to, Trip Details this claim relates to, Reason for trip, Clients Name, etc. If left blank, the expense will be bounced back to the team member to complete this portion.\n- The maximum monthly limit to be reimbursed is $10K USD (or local currency equivalent). Once this limit has been reached, all expense items will need to be approved by the A/P team in Navan.  This limit may be increased for Team Members whose positions require more spend (eg. Field Marketing), but the increase request needs to be submitted via an issue for approval by the VP or higher in the Accounting Organization. Due to the nature of their roles, E-Group members have a maximum monthly limit to be reimbursed of $20K USD before additional approvals are required.\n- Expenditures related to client entertainment or marketing must be necessary, prudent, and job-related.\n- Expenses that span longer than a month must be submitted on a monthly basis (eg. Although you paid for a year upfront for the internet, you must divide the total by 12 months and submit the cost monthly).\n- Personal credits and gift cards: GitLab will reimburse only the actual out-of-pocket amount paid by the employee. If personal credits, gift cards, rewards points, or other discounts are applied to a business purchase, reimbursement will be limited to the net amount charged to the employee's personal payment method.\nExample: An employee purchases a $100 monitor and applies a $50 gift card. GitLab will reimburse $50 (the amount actually paid), not the pre-discount price of $100.\n- Expense items must clearly state if the spend includes amounts for clients / non-Team Members. Tax requirements in certain countries require us to account for client spending differently.\n- Anything submitted outside of these guidelines will be flagged as Out of Policy.\n- All work-related expenses (internet, co-working space, other monthly subscription, etc.) are not reimbursable while on Leave of any kind.\n- For PEO's, as you are aware with Navan, the system will automatically reimburse in the currency of the GitLab organization you are employed. To ensure you are reimbursed in the currency in which your PEO needs to be invoiced please submit your expenses in the payment currency you will be invoicing the PEO in. i.e. if you invoice your PEO in USD, then convert the expense into USD prior to submitting the expense report in Navan. This will then allow you to know the exact amount to invoice the PEO every month. If this is not doable then we will convert the currency using the FX rates from Netsuite on the day this expense is transferred to payroll for payment to the PEO. To find out the actual amount submitted in Navan, we can provide you a list of the expenses submitted for each month.  Please request this monthly by submitting a [Compass](/handbook/eta/corporate-it/compass/compass-guide/) ticket so we can provide you the needed information.\n- As with any third-party, it is best practice to limit the amount of personal data shared. The inclusion of personal data on your receipts is not required to submit an expense, so feel free to redact personal data for increased privacy. However, this is not a required step. For those that choose not to redact personal data from your expense receipts, the privacy and security controls in place at Navan were evaluated and they are designed to adequately protect your information."
		},
		{
			"id": "S-finance-spending-company-money-guidelines",
			"page": "Spending Company Money",
			"titre": "Guidelines",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/spending-company-money.md#L7-L14",
			"commit": "48b3719",
			"texte": "1. As a public company, GitLab has an obligation to act in the best interests of the corporation and its shareholders. This obligation is shared by all team members and is the basis of our global travel and expense policy as a public company; team members must be thoughtful in spending the Company's money.\n1. Spending Company money includes travel and expenses.\n1. You may privately use GitLab property, a MacBook for example, to check your private e-mails or watch a movie as long as it does not violate the law, harm GitLab, or interfere with Intellectual Property. More details can be found in the [Internal Acceptable Use Policy](/handbook/people-group/acceptable-use-policy).\n1. File your expense report in a timely manner, as expense claims over 90 days from purchase date will not be reimbursed unless approved by your Manager.  The sooner it is submitted, the sooner you will get reimbursement.\n1. If team members knowingly submit expenses for reimbursement for personal purchases that are not covered in the expense policy, this is a violation of our [Code of Business Conduct & Ethics](https://s204.q4cdn.com/984476563/files/doc_downloads/govdoc/GitLab-Code-of-Business-Conduct-Ethics-2024-06-25.pdf)."
		},
		{
			"id": "S-finance-accounts-payable-corp-credit-cards-2-general-guidelines",
			"page": "Navan Purchasing Card",
			"titre": "2. General Guidelines",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/accounts-payable/corp-credit-cards.md#L27-L38",
			"commit": "48b3719",
			"texte": "- All card charges require a receipt, with exception of US team members in which receipts are required for\nanything over $50. Receipts must be uploaded into Navan within 30 days of the transaction date.\n- If a card holder is missing a receipt, a [Missing Receipt Affidavit](https://docs.google.com/spreadsheets/d/179q0Wos-CemLCe1uxgMpZ80JukSC4KYx8JICFgHzN0I/edit?usp=sharing) will need to be completed and attached to the expense.  Note: Missing Receipt Affidavit should be attached as a PDF.\n- Ensure to use the appropriate Expense type for proper allocation. If the expense type is not on the list, you may use the \"Other\" category and add any supporting details in the description field.\n- If applicable, add expense tags under \"Classifications\" to the related purchase. Common expense tag examples include company wide events, marketing campaigns and professional service engagements.\n- Non-Permissible items will be flagged upon charge. Please ensure to use the card for permissible items only.\n- Purchases on your card should not exceed $5,000 USD for each transaction annually.\n- If your purchase will be over $5,000 USD, you will need to enter a Purchase Requisition in Zip.\n- If a charge is made in error, please reach out to the Expense admin team by raising a Compass ticket. We ask to avoid making charges in error at all cost."
		},
		{
			"id": "S-finance-expenses-team-member-significant-life-events-and-team-member-gifts",
			"page": "Global Travel and Expense Policy",
			"titre": "Team Member Significant Life Events and Team Member Gifts",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L480-L498",
			"commit": "48b3719",
			"texte": "- Cash or cash equivalents, such as gift cards, are not allowed; Qualified gifts are capped at $125 per transaction.\n- Managers are able to send Gifts and Flowers on behalf of their team members in acknowledgment of significant life events such as well wishes ahead of surgery, or the loss of a loved one. Baby gifts are not reimbursable as GitLab already sends them a [gift](/handbook/people-group/celebrations/#new-parent-swag).\n- Any People Manager can send a gift or flowers to any Team Member at GitLab to let them know they are thinking about them. Examples include:\n  - A new Team Member recently purchased a new home and shared their news with others. A People Manager sends a \"Home Sweet Home\" doormat as a congratulatory gift.\n  - While working a People Manager noticed a Team Member's children in the background of a Zoom call and surprised the kids with a new game.\n  - A Team Member wasn't feeling well, which was noticed by a People Manager who sent a care package of food as a 'get well soon' gesture.\n- The cost of the gifts and flowers provided to GitLab Team Members will be allocated to the senders departmental budget. The allowable cost for gifts is up to $125 USD (including shipping) per gift.\n- If you would like to buy holiday gifts for your team, these need to be done personally and should not be expensed.\n- People Managers are to use their own personal card for expense reimbursement. People Managers will need to be sure to use Team `EmployeeGiftsFlowers` and the account 6028 in Navan Expense for the expense.\n- For further questions regarding expensing of gifts and flowers, please reach out to the AP team by submitting a request under the `Expenses -> General Expenses` page of [Compass](/handbook/eta/corporate-it/compass/compass-guide/).\n\n{{% panel header=\"**Coding**\" header-bg=\"green\" %}}\n\n- **Expense Type / Navan Policy Category:** Gifts - internal\n- **Classification:** EmployeeGiftsFlowers\n{{% /panel %}}"
		},
		{
			"id": "S-finance-expenses-hotels",
			"page": "Global Travel and Expense Policy",
			"titre": "Hotels",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L192-L207",
			"commit": "48b3719",
			"texte": "- When you book Hotels through Navan Travel, hotel room charges and the applicable taxes will be paid directly by GitLab through a central virtual card - the same way the company handles flights and train travel. The virtual card details will appear in Navan, our travel and expense platform, 24 hours before check-in and the hotel will automatically charge your room and taxes to this card.\n- If you do not incur any additional hotel charges, there will be no need to submit an expense report for your stay.\n- You will still be required to provide a personal credit card at check-in for any potential charges, such as room service, parking, minibar, or other extras.\n- Incidental expenses that are business-related and within policy still are required to be submitted through an expense report.\n- Further information can be found on [Navan Help Centre](https://app.navan.com/app/helpcenter/articles/travel/myself/booking-hotels/virtual-cards-for-pay-at-hotel-bookings)\n- When hotel rooms are booked outside Navan - approval required by Manager and AP Admin.\n- Hotel stays are reimbursable up to $300 USD (or equivalent local currency) inclusive of tax per night for standard rooms, with a 7 day booking lead time.\n- However, the lodging policy in Navan is set up as a “Dynamic Policy” which calculates a fair market price for every search based on travel dates and destinations. This allows for some room in price in case the $300 USD limit is really not applicable to that area. And similar to airfare, any purchases that are over 20% of the Dynamic Policy will be flagged for further review by your manager.\n- Always choose the refundable room booking unless the only available option is a non refundable room.\n- The exception is the Corporate Events hotel room blocks organized by the internal team or if the conference hotel room block has better pricing than Navan.\n- The hotel room block's pricing is generally within the bounds of the $300USD/night and in the event it is over that amount, please contact the AP team for an exception to be granted.\n- Conference hotel room blocks or Corporate Events organized blocks will still need to be charged to a personal credit card and then submitted for reimbursement via Navan Expense.\n- Always bring a credit card with you when traveling for company business if you have one. Hotels will generally expect you to have a physical credit card to present upon check-in. This credit card will be kept on file for the duration of your stay. Even if your lodging was pre-paid by the company or by using a company credit card, the Hotel may still require a card to be on file for \"incidentals\"."
		},
		{
			"id": "S-finance-expenses-meals-company-provided-while-traveling",
			"page": "Global Travel and Expense Policy",
			"titre": "Meals: Company Provided while Traveling",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L229-L240",
			"commit": "48b3719",
			"texte": "- Meals while traveling on Company business  are reimbursable, up to $120 USD (or local equivalent currency) per day.\n- Each Team Member must submit their own receipts for reimbursement, so ensure to separate billing when going to meals with groups of Team Members. If this is not practicable to do due to the group size, then the most senior Team Member present should pay the bill and submit for reimbursement.\n- To be used for team activities and food/beverages associated with travel on Company business. Refer to our Travel Handbook Page.\n- Tips are acceptable up to 20% and should be detailed accordingly in the description box. This should be included in the final price to stay within the Policy limits. For US team members, cash tips under $50 do not need a receipt.\n- Please also add a description for the trip/reason for travel.\n\n{{% panel header=\"**Coding**\" header-bg=\"green\" %}}\n**Expense Type / Navan Policy Category:** Traveling: meals for myself\n{{% /panel %}}"
		},
		{
			"id": "S-finance-expenses-equipment",
			"page": "Global Travel and Expense Policy",
			"titre": "Equipment",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L414-L438",
			"commit": "48b3719",
			"texte": "- These amounts were set after a thorough analysis and review of Team Members' expense data during the previous two years and benchmarked with other remote companies. Anything over this amount will be at the expense of the Team Member and no exceptions will be made.\n- As you onboard and start your GitLab journey, new hires will receive a 1,500 USD (or equivalent local currency) stipend to help you towards setting up your home office in your first year. Purchase the items you need using your own funds and submit a claim in Navan for reimbursement. Select the Expense Type: Work From Home – New Hire Stipend.\n- Existing Team Members will get a yearly refresh of 500 USD (or equivalent local currency) to purchase upgrades, replacements, or enhancements to your home office setup. This only applies to Team Members who have been employed the entire previous calendar year. This excludes laptops - please connect with the IT team if you require a replacement laptop.\n- We want you to set up your office the way you want it. Although we don't want to put any restrictions regarding which office equipment you may purchase, we would like to outline what is covered under the term Office Equipment.\n- What's included - Essential items which you will need to ensure you are able to perform your role in GitLab should include chair, desk, monitor, Laptop (provided), headset, external mic, external keyboard and external mouse.\n- Further to this, items like additional monitors, laptop stand, external webcam, supplementary lighting, laptop bag/case, can also be considered and expensed using the Stipend/Allowance.\n- Any items outside this will fall under an exception to the policy and will require approval prior to purchase via the Compass process - `Expenses -> Home Office Equipment` page of [Compass](/handbook/eta/corporate-it/compass/compass-guide/).\n- In addition the following items are not reimbursable: Phones, watches, smart speakers, smart TVs/smart monitors, walking pads/treadmills,tablets, book shelves, shelves, Cabinets, other furniture, wifi Mesh, Routers, Extenders/Boosters.\n- Purchasing from Private Sellers (e.g. either new or used equipment) is allowed. To expense them, attach the screenshot of your transaction with the seller showing the amount agreed upon, payment method, and item details in the description field. If paid via online transfer, attach the receipt for back up.\n- If you have any doubts please connect with the Expense Team by submitting a request under the `Expenses -> Home Office Equipment` page of [Compass](/handbook/eta/corporate-it/compass/compass-guide/). Please note that these purchases are still reviewed by your manager and accounting teams, and any misappropriation of these funds will be flagged.\n\n##### New Hires- 1,500 USD (or equivalent local currency) Guidelines\n\n- Purchase the items you need using your own funds and submit a claim in Navan for reimbursement. Select the Expense Type: Work From Home – New Hire Stipend.\n- Please ensure any equipment purchased is compliant with policy. See below for listing.\n\n##### Existing Team Members- 500 USD (or equivalent local currency) Refresh Guidelines\n\n- This is a yearly refresh amount. It will reset at the beginning of each calendar year (January 1 to December 31).\n- The Navan Virtual Card cannot be used for the yearly refresh. Team Members should use their own method of payment and submit their expenses in Navan.\n- Any unused funds will not roll over to the next year.\n- Team Members hired within the previous calendar year are not eligible. For example, a Team Member who started 2023-05-10 will get their first refresh amount on 2025-01-01."
		},
		{
			"id": "S-finance-expenses-6-purchase-cards",
			"page": "Global Travel and Expense Policy",
			"titre": "6. Purchase Cards",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L746-L751",
			"commit": "48b3719",
			"texte": "**Navan Purchase Card**\n\nThese virtual cards within Navan are only utilized by the AP team, and they are used solely for providing new Team Members with a $1,500 USD (or local currency equivalent) stipend for their home office set up. These cards were set up to ensure that Team Members do not spend outside of this amount, as well as ensuring the stipend is only available during their first year of employment. Within the controls in Navan, these cards are only accessible to the AP Admins team, and are not accessible to Team Members."
		},
		{
			"id": "S-people-group-general-onboarding-tanewki-tips-equipment-and-expenses",
			"page": "TaNewKi Tips",
			"titre": "Equipment and Expenses",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/people-group/general-onboarding/tanewki-tips.md#L122-L143",
			"commit": "48b3719",
			"texte": "**Q: Can I purchase work items before my start date and get reimbursed later?**\n\nA: We recommend waiting until your start date, as you'll receive a virtual card with funds for equipment purchases. If you do make purchases before starting, email [adresse retirée] immediately, as these will count against your onboarding funds.\n\n**Q: What if my GitLab laptop hasn't arrived by my first day?**\n\nA: You're welcome to use a personal laptop temporarily. Just postpone any hardware-related security setup tasks until your GitLab laptop arrives.\n\n**Q: How do I get reimbursed for a laptop I purchased for work?**\n\nA: You'll gain access to Navan (our expense system) during your first week. Submit your receipts through this platform for reimbursement.\n\n**Q: Can I work from a co-working space instead of home?**\n\nA: Absolutely! Just review our co-working space guidelines once you get started in the internal handbook before signing any agreements.\n\n**Q: Does GitLab provide funds for home office equipment?**\n\nA: Yes! All new team members receive $1,500 USD (or local equivalent) via a [virtual card](https://internal.gitlab.com/handbook/finance/expenses/#equipment) for office equipment purchases."
		},
		{
			"id": "S-finance-accounts-payable-corp-credit-cards-5-out-of-policy-transactions",
			"page": "Navan Purchasing Card",
			"titre": "5. Out of Policy Transactions",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/accounts-payable/corp-credit-cards.md#L146-L153",
			"commit": "48b3719",
			"texte": "- Expenses flagged as \"Out of Policy\" in Navan may mean that the expense requires additional review due to requiring certain attachments (ie an approved issue) and approvals.\nUpon review, if more clarification is needed for a certain expense, the AP team will contact the team member via Navan to ask for justification of the transaction before approving or rejecting the expense.\n- Any exception to the policy is granted or denied at the discretion of the AP Admins. If the Admins determine that additional input is required, they will escalate the request to the team member's manager to make a final decision. Exception approvals can be granted within the Navan tool or via a Compass ticket.\n- Card members can be granted a higher limit than the allotted monthly $10K USD (or local currency) limit with an approved issue.\n- If any charges/expenses are rejected, the cardholder is responsible to reimburse GitLab."
		},
		{
			"id": "S-finance-expenses-marketing-related-expenses",
			"page": "Global Travel and Expense Policy",
			"titre": "Marketing- related expenses",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L538-L550",
			"commit": "48b3719",
			"texte": "- Small purchases for marketing events which are under $5,000 USD and which cannot be paid through the Procurement Process (Zip) are reimbursable.\n- Up to $5,000 can be expensed via Navan.\n- >$5,000 needs to go through the procurement process in [Zip](/handbook/business-technology/enterprise-applications/guides/zip-guide/).\n\n{{% panel header=\"**Coding**\" header-bg=\"green\" %}}\n\n- **Expense Type / Navan Policy Category:** Marketing\n- **GL Code NON-COGS:** Multiple- will be required to choose GL account\n- **GL Code COGS:** Multiple- will be required to choose GL account\n{{% /panel %}}"
		},
		{
			"id": "S-security-policies-and-standards-password-standard-password-requirements",
			"page": "GitLab Password Standards",
			"titre": "Password Requirements",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/security/policies_and_standards/password-standard.md#L34-L43",
			"commit": "48b3719",
			"texte": "- Minimum Length = 12 characters\n- Special Characters = No\n- Password Reuse = No\n- Password expiration = No\n- Multi-factor authentication (MFA) = Yes, whenever possible\n\nTo make a secure password you can remember, consider using a [combination of 5 or more random words](https://medium.com/peerio/how-to-build-a-billion-dollar-password-3d92568d9277#67c2) or [generate in 1Password](/handbook/security/corporate/systems/1password/) and store. This helps ensure the password isn't easily guessable and will be unique across sites."
		},
		{
			"id": "S-security-policies-and-standards-password-standard-system-password-configuration-requirements",
			"page": "GitLab Password Standards",
			"titre": "System Password Configuration Requirements",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/security/policies_and_standards/password-standard.md#L54-L67",
			"commit": "48b3719",
			"texte": "- For systems where a password can be configured the minimum password length needs to be set to 12 characters.\n- The use of special characters is not required or even recommended.\n- If a particular system requires a password history, configuration should be set for 25 remembered passwords.\n- Passwords are not acceptable if they match the subsequent patterns, and must be checked against commonly used or expected patterns, including: known breached password lists, dictionary words, repetitive or sequential characters, or context specific words such as the name of the service, username, or derivatives thereof.\n- System administrators of applications and/or devices must change default passwords.\n- System administrators need to enable password strength on third party applications and/or tools, where applicable.\n- For applications where a password is the only source of authentication, a password must be expired within a maximum of 90 calendar days.\n- Systems should monitor and log failed login attempts.\n- Information related to authentication failed login attempts need to be recorded within the application logs if technically feasible; such as: name, date, number of failed attempts, unique log identifier.\n- Repeated failed login attempts need to trigger a temporary account lockout after 10 failed attempts. If the particular system will not support lockout after 10 attempts or less, the lockout needs to be configured to the minimum value allowed by the system. The lockout may end after a designated period of time, or require a manual unlock, depending on the profile of the application.\n- [Multi Factor Authentication](https://en.wikipedia.org/wiki/Multi-factor_authentication) (MFA) must be enforced."
		},
		{
			"id": "S-finance-expenses-internet-travelling",
			"page": "Global Travel and Expense Policy",
			"titre": "Internet - Travelling",
			"url": "https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/48b3719201dd36b01499c7bddb5294ca7b8eef21/content/handbook/finance/expenses.md#L304-L312",
			"commit": "48b3719",
			"texte": "- Internet while traveling is reimbursable for up to $50 USD (or local equivalent currency) per day.\n- Please provide trip details on the description box.\n\n{{% panel header=\"**Coding**\" header-bg=\"green\" %}}\n**Expense Type / Navan Policy Category:** Traveling: internet access\n{{% /panel %}}"
		}
	],
	"liens": [
		{
			"source": "F-gl-repas-equipe",
			"cible": "S-finance-accounts-payable-corp-credit-cards-3-permissible-items",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-repas-equipe",
			"cible": "S-finance-expenses-traveling-team-events-and-meals",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-delai-depense",
			"cible": "S-finance-expenses-3-general-guidelines",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-delai-depense",
			"cible": "S-finance-spending-company-money-guidelines",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-justificatif",
			"cible": "S-finance-expenses-3-general-guidelines",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-justificatif",
			"cible": "S-finance-accounts-payable-corp-credit-cards-2-general-guidelines",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-cadeau",
			"cible": "S-finance-accounts-payable-corp-credit-cards-3-permissible-items",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-cadeau",
			"cible": "S-finance-expenses-team-member-significant-life-events-and-team-member-gifts",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-hotel",
			"cible": "S-finance-expenses-hotels",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-repas-voyage",
			"cible": "S-finance-expenses-meals-company-provided-while-traveling",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-equipement",
			"cible": "S-finance-expenses-equipment",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-equipement",
			"cible": "S-finance-expenses-6-purchase-cards",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-equipement",
			"cible": "S-people-group-general-onboarding-tanewki-tips-equipment-and-expenses",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-plafond-mensuel",
			"cible": "S-finance-expenses-3-general-guidelines",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-plafond-mensuel",
			"cible": "S-finance-accounts-payable-corp-credit-cards-5-out-of-policy-transactions",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-achat-navan",
			"cible": "S-finance-expenses-3-general-guidelines",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-achat-navan",
			"cible": "S-finance-expenses-marketing-related-expenses",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-mdp",
			"cible": "S-security-policies-and-standards-password-standard-password-requirements",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-mdp",
			"cible": "S-security-policies-and-standards-password-standard-system-password-configuration-requirements",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "F-gl-internet-voyage",
			"cible": "S-finance-expenses-internet-travelling",
			"type": "enonce",
			"valide": true
		},
		{
			"source": "S-finance-accounts-payable-corp-credit-cards-3-permissible-items",
			"cible": "E-gl-ap",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-finance-accounts-payable-corp-credit-cards-2-general-guidelines",
			"cible": "E-gl-ap",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-finance-accounts-payable-corp-credit-cards-5-out-of-policy-transactions",
			"cible": "E-gl-ap",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-finance-expenses-3-general-guidelines",
			"cible": "E-gl-finance",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-finance-expenses-traveling-team-events-and-meals",
			"cible": "E-gl-finance",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-finance-spending-company-money-guidelines",
			"cible": "E-gl-finance",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-finance-expenses-hotels",
			"cible": "E-gl-finance",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-security-policies-and-standards-password-standard-password-requirements",
			"cible": "E-gl-securite",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "S-people-group-general-onboarding-tanewki-tips-equipment-and-expenses",
			"cible": "E-gl-people",
			"type": "appartient",
			"valide": true
		},
		{
			"source": "O-gl-navan",
			"cible": "F-gl-achat-navan",
			"type": "depend",
			"valide": true
		},
		{
			"source": "O-gl-navan",
			"cible": "F-gl-plafond-mensuel",
			"type": "depend",
			"valide": true
		},
		{
			"source": "O-gl-navan",
			"cible": "F-gl-justificatif",
			"type": "depend",
			"valide": true
		}
	]
};
