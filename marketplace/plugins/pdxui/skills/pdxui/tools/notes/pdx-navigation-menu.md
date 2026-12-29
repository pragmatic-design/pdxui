Use `pdx-navigation-menu` for public destinations. Give it a label and
use `pdx-navigation-menu-item` with an href or a panel snippet. The default
fits a panel to its contents. Set `panel-width="full"` on the menu to span
the bar. Narrow screens use inline disclosures. Bind `::value="open"`
to the open key, initially an empty string. Give the panel a stable value
and keep its links in the generated HTML. Condition just expensive media
on the selected key, so mobile readers pay for the image only on opening.
