/* One editable component library for desktop, tablet and phone entry pages. */
(function () {
  'use strict';
  const icon = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 11h-6V5h-2v6H5v2h6v6h2v-6h6z"/></svg>',
    minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 11h14v2H5z"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" d="m9 6 6 6-6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m18 7.5-1.5-1.5-4.5 4.5L7.5 6 6 7.5l4.5 4.5L6 16.5 7.5 18l4.5-4.5 4.5 4.5 1.5-1.5-4.5-4.5z"/></svg>',
    localeClose: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon fill="currentColor" points="20 5.6 18.4 4 12 10.4 5.6 4 4 5.6 10.4 12 4 18.4 5.6 20 12 13.6 18.4 20 20 18.4 13.6 12 20 5.6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2m0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8m4.2-5.4-.8 1.2-4.2-2.8V6h1.5v6.2z"/></svg>',
    age: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2m0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8m-1-6.5h2l.5-6a1.5 1.5 0 0 0-3 0zm1 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3"/></svg>',
    cart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 18a2 2 0 1 0 0 4 2 2 0 0 0 0-4m10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4M7.2 13h10.3a2 2 0 0 0 1.8-1.1L22 4H6L5 2H1v2h2.7l3.6 7.6-1.3 2.4A2 2 0 0 0 7.7 17H20v-2H8l1-2zm.1-7h11.8l-1.6 5H9.7z"/></svg>'
  };
  const closeButton = svg => `<button type="button" class="legacy-button legacy-dialog__close" aria-label="Закрыть" onClick="{{close}}">${svg}</button>`;
  const close = closeButton(icon.close);
  const localeClose = closeButton(icon.localeClose);
  const components = {
    LegacyStorefront: `
      <div class="legacy-shell" style="{{themeStyle}}">
        <div class="legacy-page" inert="{{backgroundInert}}" aria-busy="{{storefrontBusy}}">
          <sc-if value="{{skeletonVisible}}"><dc-import name="LegacySkeletonHeader"></dc-import></sc-if>
          <sc-if value="{{storefrontReady}}"><dc-import name="LegacyHeader"></dc-import></sc-if>
          <main class="legacy-main legacy-container">
            <sc-if value="{{skeletonVisible}}"><dc-import name="LegacyCatalogSkeleton"></dc-import></sc-if>
            <sc-if value="{{catalogVisible}}"><dc-import name="LegacyCatalog"></dc-import></sc-if>
            <sc-if value="{{success}}"><dc-import name="LegacyConfirmation"></dc-import></sc-if>
          </main>
          <sc-if value="{{storefrontReady}}"><footer class="legacy-footer legacy-container">
            <span>© TravelLine: Platform ― автоматизация процессов для гостиничного бизнеса. {{year}}</span>
            <span>Номер записи в Едином реестре объектов классификации: <a href="https://tourism.fsa.gov.ru/ru/resorts/hotels/b6f82134-c607-11ef-92da-85f68cf8749c/about-resort" target="_blank" rel="noopener noreferrer">С502024016385</a></span>
          </footer></sc-if>
          <sc-if value="{{hasCart}}"><dc-import name="LegacyFloatingCart"></dc-import></sc-if>
          <sc-if value="{{analyticsOpen}}"><dc-import name="LegacyAnalytics"></dc-import></sc-if>
        </div>
        <div role="status" aria-live="polite" class="sr-only">{{live}}</div>
        <sc-if value="{{serviceOpen}}"><dc-import name="LegacyService"></dc-import></sc-if>
        <sc-if value="{{cartOpen}}"><dc-import name="LegacyCart"></dc-import></sc-if>
        <sc-if value="{{guestOpen}}"><dc-import name="LegacyGuest"></dc-import></sc-if>
        <sc-if value="{{localeOpen}}"><dc-import name="LegacyLocale"></dc-import></sc-if>
        <sc-if value="{{galleryOpen}}"><dc-import name="LegacyGallery"></dc-import></sc-if>
        <dc-import name="LegacyDemo"></dc-import>
      </div>`,
    LegacyAnalytics: `
      <section class="legacy-analytics" aria-label="Сбор аналитических данных">
        <p class="legacy-analytics__text">Мы собираем данные о ваших действиях в сервисе, чтобы улучшать его работу и удобства использования. Подробнее — в <span class="legacy-analytics__terms">условиях обработки аналитических данных</span>.</p>
        <div class="legacy-analytics__actions">
          <button type="button" class="legacy-button legacy-button--secondary" onClick="{{declineAnalytics}}">Не собирать данные</button>
          <button type="button" class="legacy-button legacy-button--primary" onClick="{{acceptAnalytics}}">Согласен</button>
        </div>
      </section>`,
    LegacyHeader: `
      <header class="legacy-header legacy-container">
        <div class="legacy-header__row">
          <div class="legacy-logo" role="img" aria-label="{{logoAlt}}" style="{{logoStyle}}"><sc-if value="{{yesLogo}}"><svg class="legacy-logo__yes" viewBox="323 443 1914 554" preserveAspectRatio="xMinYMid meet" aria-hidden="true"><image href="assets/yes-logo.png" width="2560" height="1440"/></svg></sc-if></div>
          <div class="legacy-header__actions">
            <sc-if value="{{networkEnabled}}"><button type="button" class="legacy-button legacy-button--secondary legacy-header__hotel" aria-haspopup="dialog" aria-expanded="{{hotelExpanded}}" aria-label="{{hotelAria}}" title="{{hotelDisplayName}}" onClick="{{openHotel}}">
              <span class="legacy-header__hotel-copy"><span class="legacy-header__hotel-heading">Апарт-отели YES</span><span class="legacy-header__hotel-label">{{hotelDisplayName}}</span></span>
              <span class="legacy-header__hotel-chevron" aria-hidden="true"></span>
            </button></sc-if>
            <sc-if value="{{hasCart}}"><button type="button" class="legacy-button legacy-button--primary legacy-cart-trigger" aria-label="{{cartAria}}" onClick="{{openCart}}">${icon.cart}<span class="legacy-cart-trigger__count">{{count}}</span><span>{{cartTotal}}</span></button></sc-if>
            <div class="legacy-header__switches">
              <button type="button" class="legacy-button legacy-button--secondary legacy-button--square" aria-haspopup="dialog" aria-label="{{languageAria}}" onClick="{{openLanguage}}"><sc-if value="{{isRussian}}"><img class="legacy-flag" src="assets/ru.svg" alt=""></sc-if>{{languageText}}</button>
              <button type="button" class="legacy-button legacy-button--secondary" aria-haspopup="dialog" aria-label="{{currencyAria}}" onClick="{{openCurrency}}">{{currency}}</button>
            </div>
          </div>
        </div>
      </header>`,
    LegacyFloatingCart: `
      <button type="button" class="legacy-floating-cart" aria-label="{{cartAria}}" onClick="{{openCart}}">
        <span class="legacy-floating-cart__icon">${icon.cart}<span class="legacy-floating-cart__count">{{count}}</span></span>
        <span class="legacy-floating-cart__summary"><span class="legacy-floating-cart__quantity">{{countLabel}}</span><strong class="legacy-floating-cart__total">{{cartTotal}}</strong></span>
        <span class="legacy-floating-cart__action">Корзина${icon.chevron}</span>
      </button>`,
    LegacySkeletonHeader: `
      <header class="legacy-header legacy-container" aria-hidden="true"><div class="legacy-header__row">
        <div class="legacy-logo"></div><div class="legacy-header__actions"><span class="legacy-skeleton legacy-skeleton--header-language"></span><span class="legacy-skeleton legacy-skeleton--header-currency"></span></div>
      </div></header>`,
    LegacyCatalogSkeleton: `
      <section class="legacy-panel" aria-label="Загрузка услуг"><div class="legacy-grid">
        <sc-for list="{{skeletonCards}}" as="card"><article class="legacy-skeleton-card" aria-hidden="true">
          <div class="legacy-skeleton legacy-skeleton--photo"></div>
          <div class="legacy-skeleton-card__body"><div class="legacy-skeleton legacy-skeleton--title"></div><div class="legacy-skeleton-card__meta"><span class="legacy-skeleton legacy-skeleton--meta"></span><span class="legacy-skeleton legacy-skeleton--meta"></span><span class="legacy-skeleton legacy-skeleton--meta"></span></div></div>
          <div class="legacy-skeleton-card__footer"><span class="legacy-skeleton legacy-skeleton--price"></span><span class="legacy-skeleton legacy-skeleton--button"></span></div>
        </article></sc-for>
      </div></section>`,
    LegacyCatalog: `
      <h1 class="sr-only">{{mainTitle}}</h1>
      <section class="legacy-panel" aria-label="{{mainTitle}}">
        <div class="legacy-grid">
          <sc-for list="{{cards}}" as="card">
            <article class="legacy-card">
              <button type="button" class="{{card.imageClass}}" onClick="{{card.gallery}}" aria-label="{{card.galleryLabel}}" disabled="{{card.noImage}}">
                <img src="{{card.imageSrc}}" alt="" decoding="async">
                <span class="legacy-card__dots" aria-hidden="true"><sc-for list="{{card.dots}}" as="dot"><span class="{{dot.className}}"></span></sc-for></span>
                <sc-if value="{{card.inCart}}"><span class="legacy-card__added">{{card.inCartText}}</span></sc-if>
              </button>
              <div class="legacy-card__body">
                <h2><button type="button" class="legacy-card__title" onClick="{{card.open}}">{{card.name}}</button></h2>
                <ul class="legacy-meta"><sc-if value="{{card.hasGuests}}"><li>${icon.age}{{card.guests}}</li></sc-if><li>${icon.clock}{{card.duration}}</li></ul>
              </div>
              <div class="legacy-card__footer"><span class="legacy-price"><small>от </small>{{card.amount}}<span class="currency"> ₽</span></span><button type="button" class="legacy-button legacy-button--primary legacy-button--square" onClick="{{card.open}}" aria-label="{{card.addLabel}}">${icon.plus}</button></div>
            </article>
          </sc-for>
        </div>
      </section>`,
    LegacyService: `
      <div class="legacy-overlay" onClick="{{overlayClick}}">
        <section class="legacy-dialog" role="dialog" aria-modal="true" aria-labelledby="option-modal-title" tabindex="-1" data-legacy-dialog="service" inert="{{nestedInert}}">
          ${close}
          <div class="legacy-dialog__scroll">
            <sc-if value="{{hasServicePhoto}}">
              <div class="legacy-service-gallery">
                <button type="button" class="legacy-service-gallery__hero" onClick="{{serviceGallery}}" aria-label="Открыть галерею"><img src="{{serviceImage}}" alt="{{svc.name}}"></button>
                <div class="legacy-service-gallery__thumbs"><sc-for list="{{thumbnails}}" as="image"><button type="button" onClick="{{image.open}}" aria-label="{{image.alt}}"><img src="{{image.src}}" alt=""></button></sc-for></div>
              </div>
            </sc-if>
            <h2 id="option-modal-title">{{serviceTitle}}</h2>
            <ul class="legacy-meta"><sc-if value="{{hasServiceGuests}}"><li>${icon.age}{{svc.guests}}</li></sc-if><li>${icon.clock}{{svc.duration}}</li></ul>
            <div class="legacy-calendar">
              <div id="service-calendar">
                <sc-if value="{{calendarClosed}}">
                  <div class="legacy-calendar__header"><span>{{month}}</span><span class="legacy-calendar__actions"><button type="button" class="legacy-button legacy-button--clear" aria-label="Предыдущие даты" disabled="{{datePrevDisabled}}" onClick="{{datePrev}}"><span class="legacy-calendar__chevron legacy-calendar__chevron--prev">${icon.chevron}</span></button><button type="button" class="legacy-button legacy-button--clear" aria-label="Следующие даты" disabled="{{dateNextDisabled}}" onClick="{{dateNext}}">${icon.chevron}</button></span></div>
                  <div class="legacy-dates" role="group" aria-label="Дата услуги"><sc-for list="{{days}}" as="day"><button type="button" class="{{day.className}}" aria-pressed="{{day.selected}}" aria-label="{{day.label}}" disabled="{{day.disabled}}" onClick="{{day.pick}}"><span>{{day.weekday}}</span><strong>{{day.number}}</strong></button></sc-for></div>
                </sc-if>
                <sc-if value="{{calendarOpen}}"><dc-import name="LegacyMonthCalendar"></dc-import></sc-if>
              </div>
              <button type="button" class="legacy-button legacy-button--clear legacy-calendar__toggle" aria-expanded="{{calendarExpanded}}" aria-controls="service-calendar" onClick="{{toggleCalendar}}">{{calendarToggleText}}<span class="{{calendarToggleIcon}}">${icon.chevron}</span></button>
            </div>
            <div class="legacy-slots" role="group" aria-label="Время услуги"><sc-for list="{{slots}}" as="slot"><button type="button" class="{{slot.className}}" aria-pressed="{{slot.selected}}" onClick="{{slot.pick}}">{{slot.time}}</button></sc-for></div>
            <sc-if value="{{hasSlot}}">
              <div class="legacy-counter-list"><sc-if value="{{hasCounterTitle}}"><h3>{{counterTitle}}</h3></sc-if><sc-for list="{{counters}}" as="counter"><div class="legacy-counter">
                <span class="legacy-counter__label">{{counter.label}}<small>{{counter.price}} {{counter.modifier}}</small></span>
                <div class="legacy-counter__controls"><span class="legacy-counter__amount">{{counter.amount}}<span class="currency"> ₽</span></span><div class="legacy-counter__stepper" role="group" aria-label="{{counter.label}}">
                  <button type="button" class="legacy-counter__step" aria-label="Уменьшить: {{counter.label}}" disabled="{{counter.decreaseDisabled}}" onClick="{{counter.decrease}}">${icon.minus}</button>
                  <span class="legacy-counter__value" role="status" aria-label="{{counter.label}}">{{counter.value}}</span>
                  <button type="button" class="legacy-counter__step" aria-label="Увеличить: {{counter.label}}" disabled="{{counter.increaseDisabled}}" onClick="{{counter.increase}}">${icon.plus}</button>
                </div></div>
              </div></sc-for></div>
            </sc-if>
            <div class="legacy-description">{{description}}</div>
          </div>
          <div class="legacy-dialog__footer"><span class="legacy-summary">{{serviceSummary}}</span><span class="legacy-price"><sc-if value="{{showFromPrice}}"><small>от </small></sc-if>{{serviceAmount}}<span class="currency"> ₽</span></span><button type="button" class="legacy-button legacy-button--primary" onClick="{{addService}}" disabled="{{addDisabled}}">Добавить</button></div>
        </section>
      </div>`,
    LegacyMonthCalendar: `
      <div class="legacy-month-calendar">
        <div class="legacy-months"><sc-for list="{{calendarMonths}}" as="month"><section class="{{month.className}}" aria-label="{{month.title}}">
          <div class="legacy-month__heading">{{month.title}}</div>
          <div class="legacy-month__weekdays" aria-hidden="true"><sc-for list="{{calendarWeekdays}}" as="weekday"><span class="{{weekday.className}}">{{weekday.label}}</span></sc-for></div>
          <div role="grid" aria-label="{{month.title}}" aria-disabled="true"><sc-for list="{{month.weeks}}" as="week"><div class="legacy-month__week" role="row"><sc-for list="{{week.days}}" as="day">
            <sc-if value="{{day.blank}}"><span role="gridcell" class="legacy-month__blank"></span></sc-if>
            <sc-if value="{{day.inMonth}}"><button type="button" role="gridcell" class="{{day.className}}" aria-label="{{day.label}}" aria-selected="{{day.selected}}" disabled>{{day.number}}</button></sc-if>
          </sc-for></div></sc-for></div>
        </section></sc-for></div>
        <div class="legacy-calendar__actions legacy-month-calendar__actions"><button type="button" class="{{calendarPrevClass}}" aria-label="Предыдущий месяц" disabled><span class="legacy-calendar__chevron legacy-calendar__chevron--prev">${icon.chevron}</span></button><button type="button" class="legacy-button legacy-button--clear" aria-label="Следующий месяц" disabled>${icon.chevron}</button></div>
      </div>`,
    LegacyCart: `
      <div class="legacy-overlay" onClick="{{overlayClick}}">
        <section class="legacy-dialog legacy-dialog--cart" role="dialog" aria-modal="true" aria-labelledby="cart-title" tabindex="-1" data-legacy-dialog="cart" inert="{{nestedInert}}">
          <header class="legacy-dialog__header legacy-dialog__header--cart"><div class="legacy-cart__heading"><h2 id="cart-title">Корзина</h2><span class="legacy-cart__badge">{{count}}</span></div>${close}</header>
          <div class="legacy-dialog__scroll legacy-dialog__scroll--below-header">
            <sc-if value="{{cartEmpty}}"><div class="legacy-empty">${icon.cart}<h3>В корзине пока нет услуг</h3><button type="button" class="legacy-button legacy-button--secondary" onClick="{{close}}">Выбрать услуги</button></div></sc-if>
            <sc-if value="{{hasCart}}">
              <section class="legacy-cart__section" aria-label="Данные гостя"><h3>Данные гостя</h3>
                <sc-if value="{{noGuest}}"><p>На кого оформить заказ?<br>Укажите имя и контакты для связи</p><button type="button" class="legacy-button legacy-button--secondary" onClick="{{openGuest}}">Ввести данные</button></sc-if>
                <sc-if value="{{hasGuest}}"><p><strong>{{guestName}}</strong><br>{{guestContact}}</p><button type="button" class="legacy-button legacy-button--clear" onClick="{{openGuest}}">Изменить данные</button></sc-if>
              </section>
              <section class="legacy-cart__section" aria-label="Заказанные услуги"><h3>Заказанные услуги</h3><ul class="legacy-cart-lines"><sc-for list="{{cartLines}}" as="line"><li class="legacy-cart-line">
                <img class="legacy-cart-line__image" src="{{line.img}}" alt=""><div class="legacy-cart-line__text"><button type="button" class="legacy-cart-line__title" onClick="{{line.edit}}">{{line.name}}</button><span class="legacy-cart-line__meta">{{line.meta}}</span></div><strong>{{line.price}}</strong><button type="button" class="legacy-cart-line__remove" aria-label="{{line.removeLabel}}" onClick="{{line.remove}}">${icon.close}</button>
              </li></sc-for></ul></section>
              <section class="legacy-cart__section" aria-label="Оплата"><h3>Оплата</h3><label class="legacy-payment"><input type="checkbox" role="switch" aria-label="Оплатить на месте" checked="{{payOnSite}}" onChange="{{onPayment}}">Оплатить на месте</label></section>
              <div class="legacy-cart__heading"><span class="legacy-summary">Итого · {{countLabel}}<br>{{paymentLabel}}</span><strong class="legacy-price">{{cartTotal}}</strong></div>
            </sc-if>
          </div>
          <sc-if value="{{hasCart}}"><div class="legacy-dialog__footer"><span class="legacy-summary"></span><button type="button" class="legacy-button legacy-button--primary" onClick="{{checkout}}">Оформить заказ</button></div></sc-if>
        </section>
      </div>`,
    LegacyGuest: `
      <div class="legacy-overlay legacy-overlay--nested" onClick="{{overlayClick}}">
        <section class="legacy-dialog legacy-dialog--small" role="dialog" aria-modal="true" aria-labelledby="guest-title" tabindex="-1" data-legacy-dialog="guest">
          <header class="legacy-dialog__header"><h2 id="guest-title">Данные заказчика</h2>${close}</header>
          <div class="legacy-dialog__scroll legacy-dialog__scroll--below-header"><form class="legacy-guest-form" onSubmit="{{saveGuest}}" novalidate>
            <label class="legacy-field">Фамилия<input name="surname" autocomplete="family-name" value="{{surname}}" onChange="{{onSurname}}" required></label>
            <label class="legacy-field">Имя<input name="name" autocomplete="given-name" value="{{firstName}}" onChange="{{onFirstName}}" required></label>
            <label class="legacy-field">Номер телефона<input name="phone" type="tel" autocomplete="tel" value="{{phone}}" onChange="{{onPhone}}" required></label>
            <label class="legacy-field">Электронная почта<input name="email" type="email" autocomplete="email" value="{{email}}" onChange="{{onEmail}}" required><small>Отправим подтверждение и чек</small></label>
            <label class="legacy-consent"><input type="checkbox" checked="{{consent}}" onChange="{{onConsent}}"><span>Я даю <a href="https://nemchinovka-park.services-catalog.travelline.ru/#consent" target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</a> и подтверждаю ознакомление с <a href="https://nemchinovka-park.services-catalog.travelline.ru/#terms" target="_blank" rel="noopener noreferrer">пользовательским соглашением</a> и <a href="https://nemchinovka-park.services-catalog.travelline.ru/#privacy" target="_blank" rel="noopener noreferrer">политикой конфиденциальности</a></span></label>
            <sc-if value="{{formError}}"><p class="legacy-form-error" role="alert">{{formError}}</p></sc-if><button type="submit" class="legacy-button legacy-button--primary">Сохранить</button>
          </form></div>
        </section>
      </div>`,
    LegacyLocale: `
      <sc-if value="{{hotelPicker}}"><dc-import name="LegacyHotelPicker"></dc-import></sc-if>
      <sc-if value="{{localePreview}}"><dc-import name="LegacyLocalePreview"></dc-import></sc-if>`,
    LegacyHotelPicker: `
      <div class="legacy-overlay legacy-overlay--nested {{hotelPickerBackdropClass}}" onClick="{{overlayClick}}">
        <section class="legacy-dialog legacy-dialog--small" role="dialog" aria-modal="true" aria-labelledby="locale-title" tabindex="-1" data-legacy-dialog="locale">
          <header class="legacy-dialog__header"><h2 id="locale-title">{{localeTitle}}</h2>${localeClose}</header>
          <div class="legacy-dialog__scroll legacy-dialog__scroll--below-header"><div class="legacy-hotel-groups">
            <sc-for list="{{hotelGroups}}" as="city"><section class="legacy-hotel-city" aria-labelledby="{{city.headingId}}">
              <sc-if value="{{city.hasDivider}}"><div class="legacy-hotel-city__divider" role="separator" aria-orientation="horizontal"><span></span></div></sc-if>
              <h3 id="{{city.headingId}}" class="legacy-hotel-city__title">{{city.name}}</h3>
              <div role="group" aria-label="{{city.name}}"><sc-for list="{{city.hotels}}" as="option"><button type="button" class="{{option.className}} legacy-hotel-option" aria-pressed="{{option.checked}}" onClick="{{option.pick}}"><span class="legacy-hotel-option__name">{{option.label}}</span><span class="legacy-hotel-option__description">{{option.description}}</span></button></sc-for></div>
            </section></sc-for>
          </div></div>
          <footer class="legacy-dialog__footer legacy-hotel-picker__footer"><button type="button" class="legacy-button legacy-button--primary" disabled="{{hotelConfirmDisabled}}" onClick="{{confirmHotel}}">Выбрать отель</button></footer>
        </section>
      </div>`,
    LegacyLocalePreview: `
      <div class="legacy-overlay legacy-overlay--nested legacy-overlay--locale" onClick="{{overlayClick}}">
        <section class="legacy-dialog legacy-dialog--locale" role="dialog" aria-modal="true" aria-labelledby="locale-title" tabindex="-1" data-legacy-dialog="locale">
          <header class="legacy-dialog__header legacy-locale__header"><h2 id="locale-title">{{localeTitle}}</h2>${localeClose}</header>
          <div class="legacy-dialog__scroll legacy-dialog__scroll--below-header legacy-locale__scroll"><div class="legacy-locale__grid" role="listbox" aria-label="{{localeTitle}}">
            <sc-for list="{{localeOptions}}" as="option"><button type="button" class="{{option.className}}" role="option" aria-selected="{{option.checked}}" disabled>
              <sc-if value="{{option.flagSrc}}"><img class="legacy-locale__flag" src="{{option.flagSrc}}" alt=""></sc-if>
              <span class="legacy-locale__text"><span>{{option.label}}</span><sc-if value="{{option.code}}"><strong>{{option.code}}</strong></sc-if></span>
            </button></sc-for>
          </div></div>
        </section>
      </div>`,
    LegacyGallery: `
      <div class="legacy-overlay legacy-overlay--nested legacy-gallery" role="dialog" aria-modal="true" aria-label="Галерея фотографий" tabindex="-1" data-legacy-dialog="gallery" onClick="{{overlayClick}}">${close}<img class="legacy-gallery__image" src="{{gallerySrc}}" alt="{{galleryAlt}}"><sc-if value="{{hasGalleryArrows}}"><button type="button" class="legacy-gallery__arrow legacy-gallery__arrow--prev" aria-label="Предыдущее фото" onClick="{{galleryPrev}}">‹</button><button type="button" class="legacy-gallery__arrow legacy-gallery__arrow--next" aria-label="Следующее фото" onClick="{{galleryNext}}">›</button></sc-if><span class="legacy-gallery__count">{{galleryCount}}</span></div>`,
    LegacyDemo: `
      <div class="legacy-demo" aria-label="Демо-настройки" inert="{{backgroundInert}}"><button type="button" class="legacy-demo__switch" role="switch" aria-checked="false" title="Демо: редизайн сетевой витрины" onClick="{{toggleRedesign}}">Редизайн<span class="legacy-demo__track"><span class="legacy-demo__knob"></span></span></button><button type="button" class="legacy-demo__switch" role="switch" aria-checked="{{networkAria}}" title="Демо: режим сетевого отеля" onClick="{{toggleNetwork}}">Сетевой отель<span class="legacy-demo__track"><span class="legacy-demo__knob"></span></span></button><select aria-label="Объём стилей" value="{{scope}}" onChange="{{onScope}}"><option value="accent">Только акцентный цвет</option><option value="all">Все стили</option></select><select aria-label="Стили отеля" value="{{themeId}}" onChange="{{onTheme}}"><sc-for list="{{themeOptions}}" as="theme"><option value="{{theme.id}}">{{theme.name}}</option></sc-for></select></div>`,
    LegacyConfirmation: `
      <section class="legacy-confirmation"><h1>Заказ оформлен</h1><sc-if value="{{hasOrder}}"><p>Номер заказа: <strong>{{orderNo}}</strong></p><ul class="legacy-cart-lines"><sc-for list="{{orderLines}}" as="line"><li class="legacy-cart-line"><img class="legacy-cart-line__image" src="{{line.img}}" alt=""><span class="legacy-cart-line__text"><strong>{{line.name}}</strong><span class="legacy-cart-line__meta">{{line.meta}}</span></span><strong>{{line.price}}</strong></li></sc-for></ul><p class="legacy-price">Итого: {{orderTotal}}</p></sc-if><p class="legacy-notice">Демонстрационный заказ сохранён только в этом браузере.</p><button type="button" class="legacy-button legacy-button--primary" onClick="{{backToCatalog}}">Вернуться к услугам</button></section>`
  };
  for (const [name, markup] of Object.entries(components)) {
    const template = document.createElement('template');
    template.dataset.dc = name;
    template.innerHTML = markup;
    document.body.appendChild(template);
    const logic = document.createElement('script');
    logic.type = 'text/x-dc-logic';
    logic.dataset.dc = name;
    logic.textContent = 'class Component extends window.' + (name === 'LegacyStorefront' ? 'LegacyRoot' : 'LegacyComponent') + ' {}';
    document.body.appendChild(logic);
  }
  // Keep the exported DC entry names, while rendering their shared implementation.
  for (const page of ['Main','Service','Cart','Success']) for (const size of ['','Tablet','Desktop']) {
    const name = page + size;
    const template = document.createElement('template');
    template.dataset.dc = name;
    template.innerHTML = '<dc-import name="LegacyStorefront"></dc-import>';
    document.body.appendChild(template);
    const logic = document.createElement('script');
    logic.type = 'text/x-dc-logic';
    logic.dataset.dc = name;
    logic.textContent = 'class Component extends DCLogic {}';
    document.body.appendChild(logic);
  }
  if (!window.ChainVersion.redirecting) DC.boot(document.body.dataset.component || 'LegacyStorefront');
})();
