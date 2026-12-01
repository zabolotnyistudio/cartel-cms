import React from 'react'

import type { Page } from '../../payload-types'
import type { SiteContext } from '../../lib/payload'
import {
  Cards,
  CTA,
  Gallery,
  Hero,
  LargeImage,
  Quotes,
  SignatureEvents,
  Stats,
  Team,
  TextImage,
  Video,
} from './blocks/basic'
import { BrandsSection, ContactsSection, InvestmentSection } from './blocks/data'
import { InquiryForm } from './InquiryForm'

type Block = NonNullable<Page['layout']>[number]

/** Виводить блоки сторінки в тому порядку, як їх розставив редактор. Приховані блоки пропускаються. */
export const RenderBlocks: React.FC<{ blocks: Page['layout']; ctx: SiteContext; pageTitle?: string | null }> = ({ blocks, ctx, pageTitle }) => {
  const visible = (blocks || []).filter((b) => !b.hidden)
  const { locale } = ctx
  const firstForm = visible.findIndex((b) => b.blockType === 'contactForm')
  return (
    <>
      {visible.map((block: Block, index) => {
        const key = block.id || `${block.blockType}-${index}`
        switch (block.blockType) {
          case 'hero':
            return <Hero key={key} {...block} locale={locale} isFirst={index === 0} pageTitle={pageTitle} />
          case 'textImage':
            return <TextImage key={key} {...block} locale={locale} />
          case 'largeImage':
            return <LargeImage key={key} {...block} locale={locale} />
          case 'gallery':
            return <Gallery key={key} {...block} locale={locale} />
          case 'cards':
            return <Cards key={key} {...block} locale={locale} />
          case 'brands':
            return <BrandsSection key={key} {...block} ctx={ctx} />
          case 'investment':
            return <InvestmentSection key={key} {...block} ctx={ctx} />
          case 'stats':
            return <Stats key={key} {...block} locale={locale} />
          case 'quotes':
            return <Quotes key={key} {...block} locale={locale} />
          case 'video':
            return <Video key={key} {...block} locale={locale} />
          case 'cta':
            return <CTA key={key} {...block} locale={locale} />
          case 'team':
            return <Team key={key} {...block} locale={locale} />
          case 'signatureEvents':
            return <SignatureEvents key={key} {...block} locale={locale} />
          case 'contacts':
            return <ContactsSection key={key} {...block} ctx={ctx} />
          case 'contactForm':
            return (
              <section key={key} className="section container form-section" id={index === firstForm ? 'form' : `form-${block.id}`}>
                <div>
                  {block.heading && <h2 className="section__title">{block.heading}</h2>}
                  {block.intro && <p className="lead pre-line">{block.intro}</p>}
                </div>
                <InquiryForm locale={locale} defaultDirection={block.defaultDirection} showDirection={block.showDirection} />
              </section>
            )
          default:
            return null
        }
      })}
    </>
  )
}
